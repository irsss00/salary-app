const express = require('express');
const path = require('path');
const multer = require('multer');
const DatabaseManager = require('./models/DatabaseManager');

const app = express();
const PORT = process.env.PORT || 3000;
const fs = require('fs');

const DB_FILE = process.env.DB_PATH || path.join(__dirname, 'salary_database.db');
const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(__dirname, 'uploads');

// Гарантуємо, що папка для тимчасових завантажень і папка під файл БД (якщо вказано шлях) існують
fs.mkdirSync(UPLOAD_DIR, { recursive: true });
fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });

const upload = multer({ dest: UPLOAD_DIR });

const dbManager = new DatabaseManager(DB_FILE);

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// API для роботи зі співробітниками 

app.get('/api/employees', async (req, res) => {
    try {
        const search = req.query.search || '';
        const list = await dbManager.getEmployees(search);
        res.json({ success: true, data: list });
    } catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
});

app.post('/api/employees', async (req, res) => {
    try {
        const created = await dbManager.addEmployee(req.body);
        res.status(201).json({
            success: true,
            message: 'Співробітника успішно додано до бази даних!',
            data: created
        });
    } catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
});

app.put('/api/employees/:id', async (req, res) => {
    try {
        const id = Number(req.params.id);
        const updated = await dbManager.updateEmployee(id, req.body);
        res.json({
            success: true,
            message: 'Дані співробітника успішно оновлено!',
            data: updated
        });
    } catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
});

app.delete('/api/employees/:id', async (req, res) => {
    try {
        const id = Number(req.params.id);
        await dbManager.deleteEmployee(id);
        res.json({
            success: true,
            message: 'Запис співробітника успішно видалено!'
        });
    } catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
});

// API для таблиці "Податки"

app.get('/api/taxes', async (req, res) => {
    try {
        const taxes = await dbManager.getTaxes();
        res.json({ success: true, data: taxes });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// API для таблиці "Нарахування зарплати"

app.get('/api/payrolls', async (req, res) => {
    try {
        const search = req.query.search || '';
        const list = await dbManager.getPayrolls(search);
        res.json({ success: true, data: list });
    } catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
});

app.post('/api/payrolls', async (req, res) => {
    try {
        const created = await dbManager.addPayroll(req.body);
        res.status(201).json({
            success: true,
            message: 'Зарплату успішно нараховано та збережено!',
            data: created
        });
    } catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
});

app.put('/api/payrolls/:id', async (req, res) => {
    try {
        const id = Number(req.params.id);
        const updated = await dbManager.updatePayroll(id, req.body);
        res.json({
            success: true,
            message: 'Запис про нарахування зарплати оновлено!',
            data: updated
        });
    } catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
});

app.delete('/api/payrolls/:id', async (req, res) => {
    try {
        const id = Number(req.params.id);
        await dbManager.deletePayroll(id);
        res.json({
            success: true,
            message: 'Запис нарахування успішно видалено!'
        });
    } catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
});

// API для підсумкової інформації

app.get('/api/summary', async (req, res) => {
    try {
        const summary = await dbManager.getSummary();
        res.json({ success: true, data: summary });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// Файлові операції (Відкрити, Зберегти або Видалити БД)

app.get('/api/database/export', (req, res) => {
    try {
        const stream = dbManager.createDatabaseReadStream();
        res.setHeader('Content-Disposition', 'attachment; filename="salary_database.db"');
        res.setHeader('Content-Type', 'application/octet-stream');
        stream.pipe(res);
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

app.post('/api/database/import', upload.single('dbFile'), async (req, res) => {
    try {
        if (!req.file) {
            throw new Error('Файл бази даних не було обрано!');
        }
        await dbManager.importDatabaseFromFile(req.file.path);
        res.json({
            success: true,
            message: 'Файл бази даних успішно відкрито та завантажено!'
        });
    } catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
});

app.post('/api/database/clear', async (req, res) => {
    try {
        const result = await dbManager.clearDatabase();
        res.json({ success: true, message: result.message });
    } catch (err) {
        res.status(400).json({ success: false, message: err.message });
    }
});

// Запуск сервера
dbManager.init()
    .then(() => {
        app.listen(PORT, () => {
            console.log(`Сервер успішно запущено: http://localhost:${PORT}`);
        });
    })
    .catch((err) => {
        console.error('Критична помилка ініціалізації БД:', err);
    });