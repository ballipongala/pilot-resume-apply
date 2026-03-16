"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { getSupabaseClient } from "@/lib/supabaseClient";

type UploadState = {
  status: "idle" | "loading" | "done" | "error";
  message?: string;
  text?: string;
};

type ParsedResume = {
  full_name: string | null;
  email: string | null;
  phone: string | null;
  summary: string | null;
};

type SaveState = {
  status: "idle" | "loading" | "success" | "error";
  message?: string;
  parsed?: ParsedResume;
};

export default function UploadPage() {
  const [fileName, setFileName] = useState<string | null>(null);
  const [uploadState, setUploadState] = useState<UploadState>({ status: "idle" });
  const [email, setEmail] = useState("");
  const [saveState, setSaveState] = useState<SaveState>({ status: "idle" });
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [isDragging, setIsDragging] = useState(false);
  const [mounted, setMounted] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  const supabase = useMemo(() => {
    try {
      return getSupabaseClient();
    } catch {
      return null;
    }
  }, []);

  useEffect(() => { setMounted(true); }, []);

  useEffect(() => {
    if (!supabase) {
      setIsAuthLoading(false);
      return;
    }

    let isMounted = true;

    const init = async () => {
      const { data } = await supabase.auth.getSession();
      const user = data.session?.user;
      if (!isMounted) return;
      setIsSignedIn(Boolean(user));
      setEmail(user?.email ?? "");
      setIsAuthLoading(false);
    };

    init();

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!isMounted) return;
      setIsSignedIn(Boolean(session?.user));
      setEmail(session?.user?.email ?? "");
    });

    return () => {
      isMounted = false;
      authListener?.subscription.unsubscribe();
    };
  }, [supabase]);

  const handleSignOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setIsSignedIn(false);
    setEmail("");
    router.push("/login");
  }, [router, supabase]);

  const handleFile = useCallback(async (file: File) => {
    setFileName(file.name);
    setSaveState({ status: "idle" });
    setUploadState({ status: "loading", message: "Reading file…" });

    try {
      const arrayBuffer = await file.arrayBuffer();
      const type = file.type.toLowerCase();

      if (type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
        setUploadState({ status: "loading", message: "Extracting text from PDF…" });
        const pdfText = await extractTextFromPdf(arrayBuffer);
        setUploadState({ status: "done", text: pdfText });
        return;
      }

      if (
        type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
        file.name.toLowerCase().endsWith(".docx")
      ) {
        setUploadState({ status: "loading", message: "Extracting text from Word document…" });
        const docText = await extractTextFromDocx(arrayBuffer);
        setUploadState({ status: "done", text: docText });
        return;
      }

      setUploadState({
        status: "error",
        message: "Unsupported file type. Please upload a PDF or Word (.docx) file.",
      });
    } catch (err) {
      console.error(err);
      setUploadState({
        status: "error",
        message: "Failed to process the file. Try a different file or refresh.",
      });
    }
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const file = e.dataTransfer.files?.[0];
      if (file) handleFile(file);
    },
    [handleFile]
  );

  const handleSave = useCallback(async () => {
    if (uploadState.status !== "done" || !uploadState.text) {
      setSaveState({ status: "error", message: "Please upload a document first." });
      return;
    }
    if (!isSignedIn || !supabase) {
      setSaveState({ status: "error", message: "Sign in first to save your resume." });
      return;
    }

    setSaveState({ status: "loading" });

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) {
        setSaveState({ status: "error", message: "Session expired. Please sign in again." });
        return;
      }

      const res = await fetch("/api/resumes", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ raw_text: uploadState.text }),
      });

      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Unable to save resume.");

      setSaveState({
        status: "success",
        message: "Resume parsed and saved successfully.",
        parsed: json.parsed,
      });
    } catch (err) {
      setSaveState({ status: "error", message: (err as Error).message });
    }
  }, [isSignedIn, supabase, uploadState]);

  const charCount = uploadState.text?.length ?? 0;
  const isUploaded = uploadState.status === "done";
  const isSaved = saveState.status === "success";

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50/30 text-zinc-900">
      {/* Navbar */}
      <nav className="sticky top-0 z-10 border-b border-zinc-200/80 bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600">
              <svg className="h-4 w-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25zM6.75 12h.008v.008H6.75V12zm0 3h.008v.008H6.75V15zm0 3h.008v.008H6.75V18z" />
              </svg>
            </div>
            <span className="font-semibold text-zinc-900">ResumeAI</span>
          </div>

          <div className="flex items-center gap-3">
            {!mounted || isAuthLoading ? (
              <div className="h-4 w-28 animate-pulse rounded-full bg-zinc-200" />
            ) : isSignedIn ? (
              <>
                <span className="hidden text-sm text-zinc-500 sm:block">{email}</span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-sm font-medium text-zinc-700 transition hover:bg-zinc-50 hover:text-zinc-900"
                >
                  Sign out
                </button>
              </>
            ) : (
              <Link
                href="/login"
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-indigo-500"
              >
                Sign in
              </Link>
            )}
          </div>
        </div>
      </nav>

      <main className="mx-auto max-w-3xl px-4 py-10 space-y-6">
        {/* Hero */}
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight text-zinc-900">
            Upload your resume
          </h1>
          <p className="text-base text-zinc-500">
            Upload a PDF or Word file — we extract the text, parse it with AI, and save the structured data.
          </p>
        </div>

        {/* Step 1 – Upload */}
        <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
          <div className="flex items-center gap-3 border-b border-zinc-100 px-5 py-3.5">
            <StepBadge n={1} done={isUploaded} />
            <div>
              <p className="text-sm font-semibold text-zinc-800">Upload file</p>
              <p className="text-xs text-zinc-400">PDF or Word (.docx)</p>
            </div>
            {isUploaded && fileName && (
              <span className="ml-auto flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                </svg>
                {fileName}
              </span>
            )}
          </div>

          <div className="p-5">
            <label
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`group relative flex cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed px-6 py-12 text-center transition-all ${
                isDragging
                  ? "border-indigo-400 bg-indigo-50"
                  : isUploaded
                  ? "border-emerald-300 bg-emerald-50/50"
                  : "border-zinc-200 bg-zinc-50 hover:border-indigo-300 hover:bg-indigo-50/40"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFile(file);
                }}
              />

              {uploadState.status === "loading" ? (
                <>
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-indigo-100">
                    <svg className="h-5 w-5 animate-spin text-indigo-600" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                  </div>
                  <p className="text-sm font-medium text-indigo-700">{uploadState.message}</p>
                </>
              ) : isUploaded ? (
                <>
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100">
                    <svg className="h-6 w-6 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-emerald-700">File ready</p>
                    <p className="text-xs text-zinc-400">Click to replace</p>
                  </div>
                </>
              ) : uploadState.status === "error" ? (
                <>
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-100">
                    <svg className="h-6 w-6 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-red-600">Upload failed</p>
                    <p className="text-xs text-zinc-500">{uploadState.message}</p>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-zinc-100 transition group-hover:bg-indigo-100">
                    <svg className="h-6 w-6 text-zinc-400 transition group-hover:text-indigo-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-zinc-700">
                      Drop your file here, or{" "}
                      <span className="text-indigo-600">browse</span>
                    </p>
                    <p className="mt-0.5 text-xs text-zinc-400">PDF, DOCX up to 10 MB</p>
                  </div>
                </>
              )}
            </label>
          </div>
        </div>

        {/* Step 2 – Preview */}
        {isUploaded && (
          <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-3.5">
              <div className="flex items-center gap-3">
                <StepBadge n={2} done={false} />
                <div>
                  <p className="text-sm font-semibold text-zinc-800">Extracted text preview</p>
                  <p className="text-xs text-zinc-400">{charCount.toLocaleString()} characters</p>
                </div>
              </div>
            </div>
            <div className="p-5">
              <pre className="max-h-72 overflow-y-auto rounded-lg bg-zinc-50 p-4 font-mono text-xs leading-relaxed text-zinc-700 ring-1 ring-zinc-200 whitespace-pre-wrap break-words">
                {uploadState.text}
              </pre>
            </div>
          </div>
        )}

        {/* Step 3 – Parse & Save */}
        {isUploaded && (
          <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
            <div className="flex items-center gap-3 border-b border-zinc-100 px-5 py-3.5">
              <StepBadge n={3} done={isSaved} />
              <div>
                <p className="text-sm font-semibold text-zinc-800">Parse with AI & save</p>
                <p className="text-xs text-zinc-400">
                  Claude extracts name, email, phone, and summary
                </p>
              </div>
            </div>

            <div className="p-5 space-y-4">
              {!isSignedIn && (
                <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                  <svg className="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
                  </svg>
                  You must{" "}
                  <Link href="/login" className="font-semibold underline underline-offset-2">
                    sign in
                  </Link>{" "}
                  to save resumes.
                </div>
              )}

              {saveState.status !== "success" && (
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saveState.status === "loading" || !isSignedIn}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saveState.status === "loading" ? (
                    <>
                      <svg className="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                      </svg>
                      Parsing and saving…
                    </>
                  ) : (
                    <>
                      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
                      </svg>
                      Parse with AI and save
                    </>
                  )}
                </button>
              )}

              {saveState.status === "error" && (
                <p className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  <svg className="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
                  </svg>
                  {saveState.message}
                </p>
              )}

              {saveState.status === "success" && saveState.parsed && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                    <svg className="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                    </svg>
                    Resume saved successfully.
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <ParsedField label="Full name" value={saveState.parsed.full_name} icon="user" />
                    <ParsedField label="Email" value={saveState.parsed.email} icon="email" />
                    <ParsedField label="Phone" value={saveState.parsed.phone} icon="phone" />
                  </div>

                  {saveState.parsed.summary && (
                    <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4">
                      <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">Summary</p>
                      <p className="text-sm leading-relaxed text-zinc-700">{saveState.parsed.summary}</p>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setFileName(null);
                      setUploadState({ status: "idle" });
                      setSaveState({ status: "idle" });
                      if (fileInputRef.current) fileInputRef.current.value = "";
                    }}
                    className="w-full rounded-xl border border-zinc-200 bg-white px-5 py-2.5 text-sm font-medium text-zinc-600 transition hover:bg-zinc-50 hover:text-zinc-900"
                  >
                    Upload another resume
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      <footer className="mx-auto max-w-3xl px-4 pb-10 pt-4 text-center text-xs text-zinc-400">
        Powered by Next.js, Supabase, and Claude AI
      </footer>
    </div>
  );
}

function StepBadge({ n, done }: { n: number; done: boolean }) {
  if (done) {
    return (
      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-100">
        <svg className="h-4 w-4 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
        </svg>
      </div>
    );
  }
  return (
    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-100">
      <span className="text-xs font-bold text-indigo-700">{n}</span>
    </div>
  );
}

function ParsedField({
  label,
  value,
  icon,
}: {
  label: string;
  value: string | null;
  icon: "user" | "email" | "phone";
}) {
  const icons = {
    user: (
      <svg className="h-4 w-4 text-zinc-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
      </svg>
    ),
    email: (
      <svg className="h-4 w-4 text-zinc-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75" />
      </svg>
    ),
    phone: (
      <svg className="h-4 w-4 text-zinc-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 002.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 01-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 00-1.091-.852H4.5A2.25 2.25 0 002.25 4.5v2.25z" />
      </svg>
    ),
  };

  return (
    <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5">
      <div className="mb-1 flex items-center gap-1.5">
        {icons[icon]}
        <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">{label}</p>
      </div>
      <p className="text-sm font-medium text-zinc-800">{value ?? <span className="text-zinc-400 font-normal">Not found</span>}</p>
    </div>
  );
}

async function extractTextFromPdf(arrayBuffer: ArrayBuffer) {
  const { getDocument, GlobalWorkerOptions } = await import("pdfjs-dist");
  GlobalWorkerOptions.workerSrc =
    "https://unpkg.com/pdfjs-dist@5.5.207/build/pdf.worker.min.js";

  const pdf = await getDocument({ data: arrayBuffer }).promise;
  const pages: string[] = [];

  for (let i = 1; i <= pdf.numPages; i += 1) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const pageText = content.items
      .map((item: any) => (item.str ? item.str : ""))
      .join(" ");
    pages.push(pageText);
  }

  return pages.join("\n\n");
}

async function extractTextFromDocx(arrayBuffer: ArrayBuffer) {
  const mammoth = await import("mammoth");
  const result = await mammoth.extractRawText({ arrayBuffer });
  return result.value;
}
