const express = require('express');
const { createProxyMiddleware } = require('http-proxy-middleware');
const jwt = require('jsonwebtoken');

const app = express();
const PORT = 3000;
const MI_CLAVE_SECRETA = "SENA_LLAVE_SECRETA_2026"; // Clave fija para evitar errores de .env

app.use(express.json());

// 1. Middleware de verificación
const verifyJWT = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) return res.status(401).json({ message: 'Acceso denegado: Token no proporcionado' });

    try {
        // Usamos la clave fija aquí
        const verified = jwt.verify(token, MI_CLAVE_SECRETA);
        req.user = verified;
        next();
    } catch (error) {
        res.status(403).json({ message: 'Token no válido o expirado' });
    }
};

// 2. Ruta de Login para obtener el Token
app.post('/auth/login', (req, res) => {
    const { username, password } = req.body;

    if (password === '123456') {
        const user = { id: 101, username: username, role: 'admin' };
        
        // Usamos la clave fija aquí también para firmar
        const token = jwt.sign(user, MI_CLAVE_SECRETA, { expiresIn: '1h' });

        return res.json({
            message: "Autenticación exitosa",
            token: token
        });
    }
    res.status(401).json({ message: "Credenciales incorrectas" });
});

// 3. Configuración de rutas
const routes = [
    {
        path: '/categoriaReceta',
        target: 'http://localhost:8087',
        protected: true,
    },
];

routes.forEach(route => {
    const middlewares = [];
    if (route.protected) middlewares.push(verifyJWT);

    middlewares.push(createProxyMiddleware({
        target: route.target,
        changeOrigin: true,
        pathRewrite: {
           [`^/categoriaReceta`]: '/api/categoriaReceta',
        },
        onProxyReq: (proxyReq, req) => {
            console.log(`[GATEWAY]: Redirigiendo ${req.method} a ${route.target}/api${route.path}`);
        },
        onError: (err, req, res) => {
            console.error("Error conectando a Java:", err.message);
            res.status(502).send("El microservicio de Java no responde");
        }
    }));

    app.use(route.path, ...middlewares);
});

app.listen(PORT, () => {
    console.log(`🚀 API Gateway corriendo en http://localhost:${PORT}`);
});