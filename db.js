async function connect() {

    if (global.connection) {
        return global.connection;    //Se já houver uma conexão estabelecida, retorna a conexão existente
    }

    const {Pool} = require('pg');
    const pool = new Pool({
        connectionString:  process.env.CONNECTION_STRING
    });

    const client = await pool.connect();    //Estabelecendo conexão com o banco de dados
    console.log('Connected to the database');

    const res = await client.query('SELECT NOW()');    //Executando uma query para testar a conexão
    console.log(res.rows[0])
    client.release();    //Liberando a conexão

    global.connection =  pool //Armazenando a conexão globalmente para ser usada em outros módulos
    return pool;
}

connect();

async function insertUser(user){
    const pool = await connect();
    const sql = 'INSERT INTO usuarios (nome, email, senha_hash, papel) VALUES ($1, $2, $3, $4)';
    const res = await pool.query(sql, [user.nome, user.email, user.senha_hash, user.papel]);
}

async function selectUserByEmail(email){
    const pool = await connect();
    const sql = 'SELECT * FROM usuarios WHERE email = $1';
    const res = await pool.query(sql, [email]);
    return res.rows[0];    //Retorna o primeiro usuário encontrado com o email fornecido
}

module.exports = {
    insertUser,
    selectUserByEmail
}