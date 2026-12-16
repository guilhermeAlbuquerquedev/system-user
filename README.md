# API de Autenticação e Questões

API REST em Node.js com Express e PostgreSQL (Supabase). Permite cadastrar usuários, fazer login com JWT e registrar as questões que cada usuário já fez.

## Tecnologias

- Node.js 18+
- Express
- PostgreSQL (hospedado no Supabase) com o driver `pg`
- `bcryptjs` para o hash das senhas
- `jsonwebtoken` para a autenticação por token
- `express-rate-limit` para limitar tentativas de login e cadastro
- `dotenv` para as variáveis de ambiente

## Pré-requisitos

- [Node.js](https://nodejs.org/) 18 ou superior
- Uma conta gratuita no [Supabase](https://supabase.com/)
- [Postman](https://www.postman.com/) ou outro cliente HTTP, para testar

## Como rodar

### 1. Instale as dependências

```bash
npm install
```

### 2. Crie o banco no Supabase

1. Crie um novo projeto no Supabase e anote a senha do banco (ela só é mostrada na criação).
2. Abra o **SQL Editor**, cole o conteúdo do arquivo [`schema.sql`](./schema.sql) e execute.

### 3. Pegue a string de conexão

1. No painel do projeto, clique em **Connect**.
2. Escolha **Session pooler** e copie a URL. Ela tem este formato:
   ```
   postgresql://postgres.SEU_PROJETO:[YOUR-PASSWORD]@aws-0-REGIAO.pooler.supabase.com:5432/postgres
   ```
3. Troque `[YOUR-PASSWORD]` pela senha do banco, sem os colchetes. Se a senha tiver caracteres especiais (`@`, `#`, `/`, `:`), codifique-os na URL (por exemplo, `@` vira `%40`).

> Use o **Session pooler** em vez da conexão direta: a direta só funciona com IPv6, e muitas redes só têm IPv4.

### 4. Configure as variáveis de ambiente

Copie o arquivo de exemplo e preencha:

```bash
cp .env.example .env
```

```
CONNECTION_STRING=postgresql://postgres.SEU_PROJETO:SUA_SENHA@aws-0-REGIAO.pooler.supabase.com:5432/postgres
JWT_SECRET=um_segredo_longo_e_aleatorio
PORT=3000
```

Para gerar um `JWT_SECRET` forte:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### 5. Inicie o servidor

```bash
npm start
```

Deve aparecer `Servidor iniciado na porta 3000`.

## Rotas

| Método | Rota | Token | Descrição |
|---|---|---|---|
| POST | `/users/cadastro` | Não | Cria uma conta |
| POST | `/users/login` | Não | Faz login e devolve o token |
| GET | `/users/me` | Sim | Dados do usuário logado |
| POST | `/users/me/questoes` | Sim | Registra uma questão como já feita |
| GET | `/users/me/questoes` | Sim | Lista as questões que o usuário já fez |

As rotas protegidas exigem o header:

```
Authorization: Bearer <token>
```

No Postman: aba **Authorization** → **Bearer Token** → cole o token, sem aspas. O token vale por 1 hora.

### POST `/users/cadastro`

Body (JSON):

```json
{
    "email": "teste@exemplo.com",
    "senha": "Senha123"
}
```

Regras:
- O email deve ser válido e ter até 254 caracteres. É salvo em minúsculas.
- A senha deve ter de 8 a 72 caracteres, com letra maiúscula, letra minúscula e número.

Respostas:
- `201`: `{ "message": "Usuário criado com sucesso" }`
- `400`: email ou senha inválidos
- `409`: já existe uma conta com este email

### POST `/users/login`

Body (JSON):

```json
{
    "email": "teste@exemplo.com",
    "senha": "Senha123"
}
```

Respostas:
- `200`: `{ "message": "Login realizado com sucesso", "token": "eyJ..." }`
- `400`: email ou senha ausentes
- `401`: email ou senha incorretos
- `429`: muitas tentativas (limite de 10 a cada 15 minutos por IP)

### GET `/users/me`

Sem body. Resposta `200`:

```json
{
    "id": "1",
    "email": "teste@exemplo.com",
    "criado_em": "2026-12-16T20:30:00.000Z"
}
```

### POST `/users/me/questoes`

Registra uma questão como já feita. O valor é o identificador da questão (de 1 a 100 caracteres). Questões repetidas não são duplicadas.

Body (JSON):

```json
{
    "questao": "Q001"
}
```

Respostas:
- `201`: `{ "message": "Questão registrada", "questoes": ["Q001"] }`
- `200`: `{ "message": "Questão já estava registrada", "questoes": ["Q001"] }`
- `400`: questão vazia ou grande demais
- `401`: token ausente, inválido ou expirado

### GET `/users/me/questoes`

Sem body. Resposta `200`:

```json
{
    "total": 1,
    "questoes": ["Q001"]
}
```

## Segurança

- Senhas guardadas com hash bcrypt (nunca em texto puro).
- Login com resposta genérica e comparação de hash mesmo para emails inexistentes, para dificultar a descoberta de quais emails existem.
- Limite de tentativas no login (10 a cada 15 minutos) e no cadastro (20 por hora), por IP.
- JWT assinado com HS256, com expiração de 1 hora.
- Cada usuário só acessa as próprias questões: o id vem do token, não do corpo da requisição.
- Tabela com RLS ativado no Supabase.
- O arquivo `.env` não vai para o repositório. Nunca publique a senha do banco nem o `JWT_SECRET`.

## Estrutura do projeto

```
.
├── index.js          # Servidor Express e rotas
├── db.js             # Conexão e consultas ao PostgreSQL
├── schema.sql        # Criação da tabela usuarios
├── .env.example      # Modelo das variáveis de ambiente
├── package.json
└── README.md
```

## Problemas comuns

| Erro | Causa provável |
|---|---|
| `JWT_SECRET não está configurado` | O `.env` não existe ou não está na raiz do projeto |
| `ENOTFOUND` ou `network is unreachable` | Está usando a conexão direta; use o Session pooler |
| `password authentication failed` | Senha errada ou com caractere especial sem codificar na URL |
| `relation "usuarios" does not exist` | O `schema.sql` não foi executado no Supabase |
| `401 Token inválido ou expirado` | Token com aspas, incompleto ou expirado; faça o login de novo |
| `429` | Limite de requisições atingido; aguarde ou reinicie o servidor |
