require('dotenv').config();
const db = require('./db')

const port = process.env.PORT;
const express = require('express');
const app = express();
app.use(express.json());    //Middleware para parsear o corpo da requisição como JSON

app.post('/users/cadastro', async (req, res) => {
    const user = req.body;
    await db.insertUser(user);
    res.status(201).send('Usuário inserido com sucesso');
});

app.get('/users/login', async (req, res) => {
    const { email, senha } = req.body;
    const user = await db.selectUserByEmail(email);

    if (!user) {
        return res.status(404).send('Usuário não encontrado');
    }else if (user.senha_hash !== senha){
        return res.status(401).send('Senha incorreta');
    }else{
        return res.status(200).send('Login bem sucedido');
    }
})

app.listen(port)