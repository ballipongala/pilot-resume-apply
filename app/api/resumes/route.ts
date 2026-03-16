import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

type ParsedResume = {
  full_name: string | null;
  email: string | null;
  phone: string | null;
  summary: string | null;
};

// ─── Resume field extraction ──────────────────────────────────────────────────

function extractEmail(text: string): string | null {
  const match = text.match(/[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/);
  return match ? match[0] : null;
}

function extractPhone(text: string): string | null {
  // Matches: +1 (123) 456-7890 | 123.456.7890 | (123) 456 7890 | +91-9876543210 etc.
  const match = text.match(
    /(?:\+?\d{1,3}[\s\-.]?)?\(?\d{3}\)?[\s\-.]?\d{3}[\s\-.]?\d{4}/
  );
  return match ? match[0].trim() : null;
}

function extractFullName(text: string): string | null {
  // The candidate's name is almost always on the first non-empty line,
  // before any contact details appear.
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  for (const line of lines.slice(0, 5)) {
    // Skip lines that look like a title, contact info, or address
    if (/[0-9@|\/\\]/.test(line)) continue;
    if (line.length < 3 || line.length > 60) continue;
    // Must look like a name: 2+ words, each starting with a capital or all-caps
    if (/^[A-Z][a-zA-Z.\-']+(?:\s+[A-Z][a-zA-Z.\-']+)+$/.test(line)) {
      return line;
    }
  }
  return null;
}

function extractSummary(text: string): string | null {
  // Look for common summary section headings
  const headingPattern =
    /^(professional\s+summary|summary|objective|career\s+objective|about\s+me|profile|overview|professional\s+profile)\s*[:\-]?\s*$/im;

  const lines = text.split(/\r?\n/);
  const headingIndex = lines.findIndex((l) => headingPattern.test(l.trim()));

  if (headingIndex === -1) return null;

  // Collect lines after the heading until we hit another section heading or a blank+heading
  const sectionHeading = /^[A-Z][A-Z\s]{3,}$|^[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\s*[:\-]\s*$/;
  const summaryLines: string[] = [];

  for (let i = headingIndex + 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (line === "") {
      // Allow one blank line inside the summary, stop on second
      if (summaryLines.length > 0 && summaryLines[summaryLines.length - 1] === "") break;
      summaryLines.push("");
      continue;
    }
    // Stop if we hit a new section heading
    if (sectionHeading.test(line) && summaryLines.length > 0) break;
    summaryLines.push(line);
  }

  const summary = summaryLines.join(" ").replace(/\s+/g, " ").trim();
  return summary.length > 10 ? summary : null;
}

function parseResume(raw_text: string): ParsedResume {
  return {
    full_name: extractFullName(raw_text),
    email: extractEmail(raw_text),
    phone: extractPhone(raw_text),
    summary: extractSummary(raw_text),
  };
}

// ─── Route handler ────────────────────────────────────────────────────────────

export async function POST(request: Request) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 500 }
    );
  }

  const token = request.headers.get("Authorization")?.replace("Bearer ", "");
  if (!token) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey);
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser(token);
  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const authedSupabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  });

  const body = await request.json();
  const raw_text: unknown = body?.raw_text;

  if (!raw_text || typeof raw_text !== "string" || !raw_text.trim()) {
    return NextResponse.json({ error: "raw_text is required." }, { status: 400 });
  }

  const parsed = parseResume(raw_text);

  const { data, error: dbError } = await authedSupabase
    .from("resumes")
    .insert([
      {
        user_id: user.id,
        full_name: parsed.full_name,
        email: parsed.email,
        phone: parsed.phone,
        summary: parsed.summary,
        raw_text,
      },
    ])
    .select();

  if (dbError) {
    return NextResponse.json({ error: dbError.message }, { status: 400 });
  }

  return NextResponse.json({ data, parsed });
}
