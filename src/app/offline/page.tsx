'use client'

export default function OfflinePage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F4F6FB] px-6 py-12 text-[#0F172A] dark:bg-[#0B0A10] dark:text-[#F8FAFC]">
      <section className="w-full max-w-xl rounded-2xl border border-[#E2E8F0] bg-white p-8 shadow-xl dark:border-[#1E1C2E] dark:bg-[#13121D] sm:p-10">
        <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-xl bg-[#7C3AED]/15 text-xl font-bold text-[#7C3AED]">M</div>
        <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-[#7C3AED]">MIDYX — Gestão Inteligente</p>
        <h1 className="mb-4 text-2xl font-bold sm:text-3xl">Conexão interrompida</h1>
        <p className="mb-4 leading-7 text-slate-600 dark:text-slate-300">
          A conexão com a internet ou com o servidor foi interrompida. Verifique sua conexão e tente novamente.
        </p>
        <p className="mb-8 leading-7 text-slate-600 dark:text-slate-300">
          As operações do CRM exigem conexão ativa. Por segurança, dados de clientes e outras informações sensíveis não são armazenados para uso offline.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-lg bg-[#7C3AED] px-5 py-3 font-semibold text-white transition hover:bg-[#6D28D9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7C3AED]"
        >
          Tentar novamente
        </button>
      </section>
    </main>
  )
}
