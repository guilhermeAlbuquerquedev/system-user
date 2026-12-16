-- Schema do banco (PostgreSQL / Supabase)
-- Rode este arquivo no SQL Editor do Supabase antes de iniciar a API.

CREATE TABLE IF NOT EXISTS public.usuarios (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email character varying(254) NOT NULL UNIQUE,
    senha_hash character varying(255) NOT NULL,
    questoes text[] DEFAULT '{}'::text[] NOT NULL,
    criado_em timestamp with time zone DEFAULT now() NOT NULL
);

-- Protege a tabela contra acesso pela API pública do Supabase.
-- Sem nenhuma policy, só a conexão direta (a da API Node) consegue ler e escrever.
ALTER TABLE public.usuarios ENABLE ROW LEVEL SECURITY;
