const { Pool } = require('pg');

const pool = new Pool({
    connectionString: process.env.CONNECTION_STRING,
    ssl: { rejectUnauthorized: false }
});

// Cache em tabela hash (Map): id -> { data, expira }
const cacheUsuarios = new Map();
const CACHE_TTL_MS = 60 * 1000;
const CACHE_MAX = 1000;

async function insertUser(user) {
    const sql = 'INSERT INTO usuarios (email, senha_hash) VALUES ($1, $2)';
    await pool.query(sql, [user.email, user.senha_hash]);
}

async function selectUserByEmail(email) {
    // Sem cache: o login precisa do senha_hash sempre atualizado
    const sql = 'SELECT id, email, senha_hash FROM usuarios WHERE email = $1';
    const res = await pool.query(sql, [email]);
    return res.rows[0];
}

async function selectUserById(id) {
    const agora = Date.now();
    const emCache = cacheUsuarios.get(id);
    if (emCache && emCache.expira > agora) {
        return emCache.data;
    }

    const sql = 'SELECT id, email, criado_em FROM usuarios WHERE id = $1';
    const res = await pool.query(sql, [id]);
    const user = res.rows[0];

    if (user) {
        if (cacheUsuarios.size >= CACHE_MAX) {
            cacheUsuarios.delete(cacheUsuarios.keys().next().value);
        }
        cacheUsuarios.set(id, { data: user, expira: agora + CACHE_TTL_MS });
    }
    return user;
}

async function addQuestao(id, questao) {
    const sql = `UPDATE usuarios
                 SET questoes = array_append(questoes, $1::text)
                 WHERE id = $2 AND NOT ($1::text = ANY(questoes))
                 RETURNING questoes`;
    const res = await pool.query(sql, [questao, id]);
    return res.rows[0]; // undefined se o usuário não existe ou a questão já estava na lista
}

async function selectQuestoes(id) {
    const sql = 'SELECT questoes FROM usuarios WHERE id = $1';
    const res = await pool.query(sql, [id]);
    return res.rows[0];
}

module.exports = { insertUser, selectUserByEmail, selectUserById, addQuestao, selectQuestoes };