const express = require('express');
const mysql = require('mysql2/promise');

const app = express();
const PORT = 3000;

// Configuración de conexión a MySQL
const dbConfig = {
  host: process.env.DB_HOST || 'mysql',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || 'rootpassword',
  database: process.env.DB_NAME || 'hola_mundo_db'
};

// Variable para almacenar la conexión
let connection;

// Función para conectar a la base de datos con reintentos
async function connectToDatabase() {
  const maxRetries = 10;
  let retries = 0;
  
  while (retries < maxRetries) {
    try {
      console.log(`Intentando conectar a MySQL (intento ${retries + 1}/${maxRetries})...`);
      connection = await mysql.createConnection(dbConfig);
      console.log('✅ Conexión exitosa a MySQL!');
      return;
    } catch (error) {
      retries++;
      console.log(`❌ Error conectando a MySQL: ${error.message}`);
      if (retries < maxRetries) {
        console.log('Reintentando en 5 segundos...');
        await new Promise(resolve => setTimeout(resolve, 5000));
      }
    }
  }
  
  console.error('No se pudo conectar a la base de datos después de varios intentos');
  process.exit(1);
}

// Función para inicializar la base de datos
async function initDatabase() {
  try {
    // Crear tabla si no existe
    await connection.execute(`
      CREATE TABLE IF NOT EXISTS mensajes (
        id INT AUTO_INCREMENT PRIMARY KEY,
        mensaje VARCHAR(255) NOT NULL,
        fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('✅ Tabla "mensajes" verificada/creada');
    
    // Verificar si ya hay mensajes
    const [rows] = await connection.execute('SELECT COUNT(*) as count FROM mensajes');
    
    if (rows[0].count === 0) {
      // Insertar mensaje inicial
      await connection.execute(
        'INSERT INTO mensajes (mensaje) VALUES (?)',
        ['¡Hola Mundo desde Node.js y MySQL!']
      );
      console.log('✅ Mensaje inicial insertado');
    }
  } catch (error) {
    console.error('Error inicializando la base de datos:', error);
  }
}

// Ruta principal
app.get('/', async (req, res) => {
  try {
    const [rows] = await connection.execute('SELECT * FROM mensajes ORDER BY fecha_creacion DESC');
    
    let html = `
      <!DOCTYPE html>
      <html lang="es">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Hola Mundo - Node.js + MySQL</title>
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            min-height: 100vh;
            display: flex;
            justify-content: center;
            align-items: center;
            padding: 20px;
          }
          .container {
            background: white;
            padding: 40px;
            border-radius: 20px;
            box-shadow: 0 20px 60px rgba(0,0,0,0.3);
            max-width: 600px;
            width: 100%;
          }
          h1 {
            color: #667eea;
            text-align: center;
            margin-bottom: 30px;
            font-size: 2.5em;
          }
          .info {
            background: #f8f9fa;
            padding: 20px;
            border-radius: 10px;
            margin-bottom: 20px;
            border-left: 4px solid #667eea;
          }
          .info p {
            margin: 10px 0;
            color: #333;
          }
          .info strong {
            color: #667eea;
          }
          .messages {
            margin-top: 30px;
          }
          .messages h2 {
            color: #764ba2;
            margin-bottom: 15px;
          }
          .message-item {
            background: #e9ecef;
            padding: 15px;
            border-radius: 8px;
            margin-bottom: 10px;
          }
          .message-text {
            color: #333;
            font-size: 1.1em;
            margin-bottom: 5px;
          }
          .message-date {
            color: #6c757d;
            font-size: 0.85em;
          }
          .badge {
            display: inline-block;
            padding: 5px 15px;
            background: #28a745;
            color: white;
            border-radius: 20px;
            font-size: 0.85em;
            margin: 5px 0;
          }
        </style>
      </head>
      <body>
        <div class="container">
          <h1>🚀 ¡Hola Mundo!</h1>
          
          <div class="info">
            <p><strong>🔷 Servidor:</strong> Node.js + Express</p>
            <p><strong>🗄️ Base de Datos:</strong> MySQL 8.0</p>
            <p><strong>🐳 Contenedores:</strong> Docker Compose</p>
            <p><span class="badge">✅ Conectado a MySQL</span></p>
          </div>
          
          <div class="messages">
            <h2>📝 Mensajes desde la Base de Datos:</h2>
    `;
    
    if (rows.length > 0) {
      rows.forEach(row => {
        const fecha = new Date(row.fecha_creacion).toLocaleString('es-DO');
        html += `
          <div class="message-item">
            <div class="message-text">${row.mensaje}</div>
            <div class="message-date">ID: ${row.id} | Fecha: ${fecha}</div>
          </div>
        `;
      });
    } else {
      html += `<p>No hay mensajes en la base de datos.</p>`;
    }
    
    html += `
          </div>
        </div>
      </body>
      </html>
    `;
    
    res.send(html);
  } catch (error) {
    res.status(500).send(`
      <h1>Error</h1>
      <p>Error al consultar la base de datos: ${error.message}</p>
    `);
  }
});

// Ruta para verificar estado de la base de datos
app.get('/api/status', async (req, res) => {
  try {
    const [rows] = await connection.execute('SELECT COUNT(*) as total FROM mensajes');
    res.json({
      status: 'OK',
      database: 'Connected',
      totalMensajes: rows[0].total
    });
  } catch (error) {
    res.status(500).json({
      status: 'ERROR',
      message: error.message
    });
  }
});

// Iniciar servidor
async function startServer() {
  await connectToDatabase();
  await initDatabase();
  
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Servidor ejecutandose en http://localhost:${PORT}`);
    console.log(`Estado de la BD: http://localhost:${PORT}/api/status`);
  });
}

startServer();