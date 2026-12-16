require('dotenv').config();
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { rateLimit } = require('express-rate-limit');
const db = require('./db');

const port = Number(process.env.PORT) || 3000;
const jwtSecret = process.env.JWT_SECRET;

if (!jwtSecret) {
    throw new Error('JWT_SECRET não está configurado');
}

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '10kb' }));

const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Muitas tentativas de login. Tente novamente em alguns minutos.' }
});

const cadastroLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 20,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Muitos cadastros a partir deste IP. Tente novamente mais tarde.' }
});

const dummyPasswordHash = bcrypt.hashSync('DummyPassword1', 12);

function normalizeEmail(email) {
    return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

function validatePassword(password) {
    return typeof password === 'string'
        && password.length >= 8
        && password.length <= 72
        && /[A-Z]/.test(password)
        && /[a-z]/.test(password)
        && /\d/.test(password);
}

app.post('/users/cadastro', cadastroLimiter, async (req, res, next) => {
    try {
        const email = normalizeEmail(req.body.email);
        const senha = req.body.senha;

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
            return res.status(400).json({ error: 'Email inválido' });
        }

        if (!validatePassword(senha)) {
            return res.status(400).json({
                error: 'A senha deve ter 8 a 72 caracteres, com letras maiúsculas, minúsculas e números'
            });
        }

        const senhaHash = await bcrypt.hash(senha, 12);
        await db.insertUser({ email, senha_hash: senhaHash });

        return res.status(201).json({ message: 'Usuário criado com sucesso' });
    } catch (error) {
        if (error.code === '23505') {
            return res.status(409).json({ error: 'Já existe uma conta com este email' });
        }
        return next(error);
    }
});

app.post('/users/login', loginLimiter, async (req, res, next) => {
    try {
        const email = normalizeEmail(req.body.email);
        const senha = req.body.senha;

        if (!email || typeof senha !== 'string') {
            return res.status(400).json({ error: 'Email e senha são obrigatórios' });
        }

        const user = await db.selectUserByEmail(email);
        const senhaValida = user
            ? await bcrypt.compare(senha, user.senha_hash)
            : await bcrypt.compare(senha, dummyPasswordHash);

        if (!user || !senhaValida) {
            return res.status(401).json({ error: 'Email ou senha incorretos' });
        }

        const token = jwt.sign(
            { sub: user.id },
            jwtSecret,
            { expiresIn: '1h', issuer: 'auth-api', algorithm: 'HS256' }
        );

        return res.status(200).json({
            message: 'Login realizado com sucesso',
            token
        });
    } catch (error) {
        return next(error);
    }
});

function requireAuth(req, res, next) {
    const authorization = req.headers.authorization;
    if (!authorization?.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Autenticação necessária' });
    }

    try {
        req.user = jwt.verify(authorization.slice(7), jwtSecret, {
            issuer: 'auth-api',
            algorithms: ['HS256']
        });
        return next();
    } catch {
        return res.status(401).json({ error: 'Token inválido ou expirado' });
    }
}

app.get('/users/me', requireAuth, async (req, res, next) => {
    try {
        const user = await db.selectUserById(req.user.sub);
        if (!user) {
            return res.status(404).json({ error: 'Usuário não encontrado' });
        }

        return res.json({
            id: user.id,
            email: user.email,
            criado_em: user.criado_em
        });
    } catch (error) {
        return next(error);
    }
});

// Registrar uma questão como já feita
app.post('/users/me/questoes', requireAuth, async (req, res, next) => {
    try {
        const questao = typeof req.body.questao === 'string' ? req.body.questao.trim() : '';

        if (questao.length < 1 || questao.length > 100) {
            return res.status(400).json({ error: 'A questão deve ter de 1 a 100 caracteres' });
        }

        const atualizado = await db.addQuestao(req.user.sub, questao);
        if (atualizado) {
            return res.status(201).json({
                message: 'Questão registrada',
                questoes: atualizado.questoes
            });
        }

        // Não atualizou: ou o usuário não existe, ou a questão já estava registrada
        const atual = await db.selectQuestoes(req.user.sub);
        if (!atual) {
            return res.status(404).json({ error: 'Usuário não encontrado' });
        }

        return res.status(200).json({
            message: 'Questão já estava registrada',
            questoes: atual.questoes
        });
    } catch (error) {
        return next(error);
    }
});

// Listar todas as questões que o usuário já fez
app.get('/users/me/questoes', requireAuth, async (req, res, next) => {
    try {
        const result = await db.selectQuestoes(req.user.sub);
        if (!result) {
            return res.status(404).json({ error: 'Usuário não encontrado' });
        }

        return res.json({
            total: result.questoes.length,
            questoes: result.questoes
        });
    } catch (error) {
        return next(error);
    }
});

app.use((error, req, res, next) => {
    if (error instanceof SyntaxError && error.status === 400 && 'body' in error) {
        return res.status(400).json({ error: 'JSON inválido' });
    }
    console.error(error);
    return res.status(500).json({ error: 'Erro interno do servidor' });
});

app.listen(port, () => {
    console.log(`Servidor iniciado na porta ${port}`);
});