const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const Employee = require('./Employee');
const Tax = require('./Tax');
const Payroll = require('./Payroll');

/**
 * Клас для управління файловою базою даних SQLite, колекціями даних у пам'яті
 * та файловими потоками введення-виведення.
 */
class DatabaseManager {
    #dbPath;
    #db;
    #employeesCache;
    #taxesCache;

    /**
     * Ініціалізує менеджер бази даних.
     * @param {string} dbPath - Шлях до файлу бази даних SQLite.
     */
    constructor(dbPath) {
        this.#dbPath = dbPath;
        this.#db = null;
        // Використання структур даних зі стандартної бібліотеки колекцій (Map)
        this.#employeesCache = new Map();
        this.#taxesCache = new Map();
    }

    /**
     * Підключається до файлу бази даних та створює необхідні таблиці, якщо їх немає.
     * Таблиці "Співробітники" та "Нарахування_зарплати" спочатку порожні,
     * а таблиця "Податки" заповнюється фіксованими ставками.
     * @returns {Promise<void>}
     */
    async init() {
        return new Promise((resolve, reject) => {
            this.#db = new sqlite3.Database(this.#dbPath, async (err) => {
                if (err) {
                    return reject(new Error('Помилка відкриття файлу БД: ' + err.message));
                }
                try {
                    await this.#run('PRAGMA foreign_keys = ON;');

                    await this.#run(`
                        CREATE TABLE IF NOT EXISTS Співробітники (
                            ID_співробітника INTEGER PRIMARY KEY AUTOINCREMENT,
                            Прізвище TEXT NOT NULL,
                            "Ім'я" TEXT NOT NULL,
                            По_батькові TEXT NOT NULL,
                            Дата_народження TEXT NOT NULL,
                            Телефон TEXT NOT NULL,
                            Email TEXT NOT NULL,
                            Дата_прийняття TEXT NOT NULL,
                            Посада TEXT NOT NULL,
                            Оклад REAL NOT NULL
                        );
                    `);

                    await this.#run(`
                        CREATE TABLE IF NOT EXISTS Податки (
                            ID_податку INTEGER PRIMARY KEY AUTOINCREMENT,
                            Назва_податку TEXT NOT NULL,
                            Відсоток REAL NOT NULL,
                            Опис TEXT
                        );
                    `);

                    await this.#run(`
                        CREATE TABLE IF NOT EXISTS Нарахування_зарплати (
                            ID_нарахування INTEGER PRIMARY KEY AUTOINCREMENT,
                            ID_співробітника INTEGER NOT NULL,
                            ID_податку INTEGER NOT NULL,
                            Місяць TEXT NOT NULL,
                            Рік INTEGER NOT NULL,
                            Оклад REAL NOT NULL,
                            Премія REAL NOT NULL,
                            Відсоток_податку REAL NOT NULL,
                            Сума_податку REAL NOT NULL,
                            До_виплати REAL NOT NULL,
                            FOREIGN KEY (ID_співробітника) REFERENCES Співробітники(ID_співробітника) ON DELETE CASCADE,
                            FOREIGN KEY (ID_податку) REFERENCES Податки(ID_податку)
                        );
                    `);

                    // Перевіряємо, чи заповнена незмінювана таблиця Податки
                    const existingTaxes = await this.#all('SELECT * FROM Податки;');
                    if (existingTaxes.length === 0) {
                        await this.#run(
                            `INSERT INTO Податки (Назва_податку, Відсоток, Опис) VALUES (?, ?, ?)`,
                            ['ПДФО + Військовий збір (стандарт)', 19.5, '18% ПДФО та 1.5% військовий збір']
                        );
                        await this.#run(
                            `INSERT INTO Податки (Назва_податку, Відсоток, Опис) VALUES (?, ?, ?)`,
                            ['Пільгова ставка (інвалідність / пільга)', 10.0, 'Знижена податкова ставка для пільгових категорій']
                        );
                        await this.#run(
                            `INSERT INTO Податки (Назва_податку, Відсоток, Опис) VALUES (?, ?, ?)`,
                            ['ФОП 3 група (єдиний податок)', 5.0, '5% від суми доходу без ПДВ']
                        );
                    }

                    await this.#refreshCaches();
                    resolve();
                } catch (e) {
                    reject(e);
                }
            });
        });
    }

    /**
     * Перевіряє, чи обраний місяць і рік нарахування не припадають на час до дати прийняття на роботу.
     * @param {string} hireDateStr - Дата прийняття на роботу (РРРР-ММ-ДД).
     * @param {string} monthName - Назва місяця нарахування українською.
     * @param {number} year - Рік нарахування.
     * @throws {Error} Якщо обраний місяць і рік настали раніше за дату працевлаштування.
     */
    #validatePayrollAfterHireDate(hireDateStr, monthName, year) {
        const monthsMap = {
            'Січень': 0,
            'Лютий': 1,
            'Березень': 2,
            'Квітень': 3,
            'Травень': 4,
            'Червень': 5,
            'Липень': 6,
            'Серпень': 7,
            'Вересень': 8,
            'Жовтень': 9,
            'Листопад': 10,
            'Грудень': 11
        };

        const monthIndex = monthsMap[monthName];
        if (monthIndex === undefined) return;

        const hireDate = new Date(hireDateStr);
        if (isNaN(hireDate.getTime())) return;

        const lastDayOfPayrollMonth = new Date(year, monthIndex + 1, 0);
        const hireDayStart = new Date(hireDate.getFullYear(), hireDate.getMonth(), hireDate.getDate());

        if (lastDayOfPayrollMonth < hireDayStart) {
            throw new Error(
                `Неможливо нарахувати зарплату за ${monthName} ${year} р., оскільки співробітника прийнято на роботу пізніше (${hireDateStr})!`
            );
        }
    }

    /**
     * Виконує SQL-запит на зміну даних.
     * @param {string} sql - SQL-запит.
     * @param {Array} [params=[]] - Параметри запиту.
     * @returns {Promise<{lastID: number, changes: number}>}
     */
    #run(sql, params = []) {
        return new Promise((resolve, reject) => {
            this.#db.run(sql, params, function (err) {
                if (err) reject(err);
                else resolve({ lastID: this.lastID, changes: this.changes });
            });
        });
    }

    /**
     * Виконує SQL-запит на вибірку всіх рядків.
     * @param {string} sql - SQL-запит.
     * @param {Array} [params=[]] - Параметри запиту.
     * @returns {Promise<Array<Object>>}
     */
    #all(sql, params = []) {
        return new Promise((resolve, reject) => {
            this.#db.all(sql, params, (err, rows) => {
                if (err) reject(err);
                else resolve(rows);
            });
        });
    }

    /**
     * Очищає записи про співробітників та нарахування зарплати,
     * зберігаючи незмінюваний довідник податків і оновлюючи кеші.
     * @returns {Promise<{message: string}>} Результат очищення.
     */
    async clearDatabase() {
        await this.#run('DELETE FROM Нарахування_зарплати;');
        await this.#run('DELETE FROM Співробітники;');
        await this.#run("DELETE FROM sqlite_sequence WHERE name IN ('Нарахування_зарплати', 'Співробітники');");
        await this.#refreshCaches();
        return { message: 'Базу співробітників та нарахувань успішно очищено!' };
    }

    /**
     * Оновлює внутрішні колекції Map для швидкого доступу до довідників.
     * @returns {Promise<void>}
     */
    async #refreshCaches() {
        const empRows = await this.#all('SELECT * FROM Співробітники;');
        this.#employeesCache.clear();
        for (const r of empRows) {
            this.#employeesCache.set(r.ID_співробітника, r);
        }

        const taxRows = await this.#all('SELECT * FROM Податки;');
        this.#taxesCache.clear();
        for (const t of taxRows) {
            this.#taxesCache.set(t.ID_податку, new Tax({
                id: t.ID_податку,
                name: t.Назва_податку,
                rate: t.Відсоток,
                description: t.Опис
            }));
        }
    }

    /**
     * Знаходить податок у кеші за ID або повертає помилку.
     * @param {number|string} rawTaxId - ID податку.
     * @returns {Tax}
     */
    #resolveTax(rawTaxId) {
        const taxId = Number(rawTaxId);
        if (!taxId || Number.isNaN(taxId)) {
            throw new Error('Потрібно обрати податкову ставку з довідника!');
        }
        const tax = this.#taxesCache.get(taxId);
        if (!tax) {
            throw new Error('Обраної податкової ставки не існує в довіднику!');
        }
        return tax;
    }

    /**
     * Повертає список усіх співробітників із можливістю пошуку за ім'ям без урахування регістру.
     * @param {string} [searchQuery=''] - Рядок пошуку за ім'ям (або ПІБ).
     * @returns {Promise<Array<Object>>} Масив записів співробітників.
     */
    async getEmployees(searchQuery = '') {
        const rows = await this.#all('SELECT * FROM Співробітники ORDER BY ID_співробітника ASC;');
        if (!searchQuery || !searchQuery.trim()) {
            return rows;
        }
        // Пошук без урахування регістру (верхній чи нижній)
        const normalizedQuery = searchQuery.trim().toLocaleLowerCase('uk-UA');
        return rows.filter((row) => {
            const firstName = String(row["Ім'я"] || '').toLocaleLowerCase('uk-UA');
            const fullName = `${row['Прізвище']} ${row["Ім'я"]} ${row['По_батькові']}`.toLocaleLowerCase('uk-UA');
            return firstName.includes(normalizedQuery) || fullName.includes(normalizedQuery);
        });
    }

    /**
     * Додає нового співробітника до бази даних.
     * @param {Object} rawData - Вхідні дані форми.
     * @returns {Promise<Object>} Створений запис співробітника.
     */
    async addEmployee(rawData) {
        const employee = new Employee(rawData);
        const res = await this.#run(
            `INSERT INTO Співробітники 
            (Прізвище, "Ім'я", По_батькові, Дата_народження, Телефон, Email, Дата_прийняття, Посада, Оклад)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                employee.getLastName(),
                employee.getFirstName(),
                employee.getMiddleName(),
                employee.getBirthDate(),
                employee.getPhone(),
                employee.getEmail(),
                employee.getHireDate(),
                employee.getPosition(),
                employee.getSalary()
            ]
        );
        await this.#refreshCaches();
        return { ...employee.toJSON(), ID_співробітника: res.lastID };
    }

    /**
     * Оновлює дані існуючого співробітника.
     * @param {number} id - ID співробітника.
     * @param {Object} rawData - Оновлені дані.
     * @returns {Promise<Object>} Оновлений запис.
     */
    async updateEmployee(id, rawData) {
        const employee = new Employee({ ...rawData, id });
        const res = await this.#run(
            `UPDATE Співробітники SET 
                Прізвище = ?, "Ім'я" = ?, По_батькові = ?, Дата_народження = ?,
                Телефон = ?, Email = ?, Дата_прийняття = ?, Посада = ?, Оклад = ?
            WHERE ID_співробітника = ?`,
            [
                employee.getLastName(),
                employee.getFirstName(),
                employee.getMiddleName(),
                employee.getBirthDate(),
                employee.getPhone(),
                employee.getEmail(),
                employee.getHireDate(),
                employee.getPosition(),
                employee.getSalary(),
                id
            ]
        );
        if (res.changes === 0) {
            throw new Error('Співробітника для оновлення не знайдено!');
        }
        await this.#refreshCaches();
        return employee.toJSON();
    }

    /**
     * Видаляє співробітника з бази даних.
     * @param {number} id - ID співробітника.
     * @returns {Promise<void>}
     */
    async deleteEmployee(id) {
        const res = await this.#run('DELETE FROM Співробітники WHERE ID_співробітника = ?;', [id]);
        if (res.changes === 0) {
            throw new Error('Запис для видалення не знайдено!');
        }
        await this.#refreshCaches();
    }

    /**
     * Повертає незмінюваний список податків.
     * @returns {Promise<Array<Object>>} Список податків.
     */
    async getTaxes() {
        await this.#refreshCaches();
        return Array.from(this.#taxesCache.values()).map((t) => t.toJSON());
    }

    /**
     * Повертає всі записи про нарахування зарплати разом із ПІБ співробітника та назвою податку.
     * @param {string} [searchQuery=''] - Фільтр за ім'ям/ПІБ співробітника.
     * @returns {Promise<Array<Object>>} Масив нарахувань.
     */
    async getPayrolls(searchQuery = '') {
        const rows = await this.#all(`
            SELECT 
                н.*,
                с.Прізвище,
                с."Ім'я",
                с.По_батькові,
                с.Посада,
                п.Назва_податку
            FROM Нарахування_зарплати н
            JOIN Співробітники с ON н.ID_співробітника = с.ID_співробітника
            LEFT JOIN Податки п ON н.ID_податку = п.ID_податку
            ORDER BY н.ID_нарахування ASC;
        `);

        if (!searchQuery || !searchQuery.trim()) {
            return rows;
        }
        const normalizedQuery = searchQuery.trim().toLocaleLowerCase('uk-UA');
        return rows.filter((row) => {
            const firstName = String(row["Ім'я"] || '').toLocaleLowerCase('uk-UA');
            const fullName = `${row['Прізвище']} ${row["Ім'я"]} ${row['По_батькові']}`.toLocaleLowerCase('uk-UA');
            return firstName.includes(normalizedQuery) || fullName.includes(normalizedQuery);
        });
    }

    /**
     * Додає нове нарахування зарплати.
     * Перевіряє, чи не була вже нарахована зарплата цьому співробітнику за вказаний місяць і рік.
     * @param {Object} rawData - Вхідні дані.
     * @returns {Promise<Object>} Створений запис нарахування.
     * @throws {Error} Якщо співробітник або податок не існує чи зарплата за цей період уже нарахована.
     */
    async addPayroll(rawData) {
        await this.#refreshCaches();
        const emp = this.#employeesCache.get(Number(rawData.employeeId));
        if (!emp) {
            throw new Error('Обраного співробітника не існує в базі даних!');
        }

        const tax = this.#resolveTax(rawData.taxId ?? rawData.tax_id);
        const taxRate = rawData.taxRate !== undefined ? rawData.taxRate : tax.getRate();
        const baseSalary = rawData.baseSalary !== undefined ? rawData.baseSalary : emp.Оклад;

        const payroll = new Payroll({ ...rawData, baseSalary, taxRate });
        this.#validatePayrollAfterHireDate(emp.Дата_прийняття, payroll.getMonth(), payroll.getYear());

        // Перевірка на дублювання нарахування за той самий місяць і рік
        const duplicate = await this.#all(
            `SELECT ID_нарахування FROM Нарахування_зарплати 
             WHERE ID_співробітника = ? AND Місяць = ? AND Рік = ?;`,
            [payroll.getEmployeeId(), payroll.getMonth(), payroll.getYear()]
        );
        if (duplicate.length > 0) {
            throw new Error(`Співробітнику (${emp.Прізвище} ${emp["Ім'я"]}) вже нараховано зарплату за ${payroll.getMonth()} ${payroll.getYear()} року!`);
        }

        const res = await this.#run(
            `INSERT INTO Нарахування_зарплати
            (ID_співробітника, ID_податку, Місяць, Рік, Оклад, Премія, Відсоток_податку, Сума_податку, До_виплати)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                payroll.getEmployeeId(),
                tax.getId(),
                payroll.getMonth(),
                payroll.getYear(),
                payroll.getBaseSalary(),
                payroll.getBonus(),
                payroll.getTaxRate(),
                payroll.getTaxAmount(),
                payroll.getNetSalary()
            ]
        );
        return { ...payroll.toJSON(), ID_податку: tax.getId(), ID_нарахування: res.lastID };
    }

    /**
     * Оновлює запис нарахування зарплати.
     * Перевіряє, щоб після редагування не виникло дублювання за той самий місяць і рік.
     * @param {number} id - ID нарахування.
     * @param {Object} rawData - Оновлені дані.
     * @returns {Promise<Object>} Оновлений запис.
     * @throws {Error} Якщо запис не знайдено або виникає дублювання за період.
     */
    async updatePayroll(id, rawData) {
        await this.#refreshCaches();
        const emp = this.#employeesCache.get(Number(rawData.employeeId));
        if (!emp) {
            throw new Error('Обраного співробітника не існує в базі даних!');
        }

        const tax = this.#resolveTax(rawData.taxId ?? rawData.tax_id);
        const taxRate = rawData.taxRate !== undefined ? rawData.taxRate : tax.getRate();
        const baseSalary = rawData.baseSalary !== undefined ? rawData.baseSalary : emp.Оклад;

        const payroll = new Payroll({ ...rawData, id, baseSalary, taxRate });
        this.#validatePayrollAfterHireDate(emp.Дата_прийняття, payroll.getMonth(), payroll.getYear());

        // Перевіряємо, чи немає ІНШОГО запису для цього ж співробітника за цей місяць і рік
        const duplicate = await this.#all(
            `SELECT ID_нарахування FROM Нарахування_зарплати 
             WHERE ID_співробітника = ? AND Місяць = ? AND Рік = ? AND ID_нарахування != ?;`,
            [payroll.getEmployeeId(), payroll.getMonth(), payroll.getYear(), id]
        );
        if (duplicate.length > 0) {
            throw new Error(`Співробітнику (${emp.Прізвище} ${emp["Ім'я"]}) вже нараховано зарплату за ${payroll.getMonth()} ${payroll.getYear()} року!`);
        }

        const res = await this.#run(
            `UPDATE Нарахування_зарплати SET
                ID_співробітника = ?, ID_податку = ?, Місяць = ?, Рік = ?, Оклад = ?,
                Премія = ?, Відсоток_податку = ?, Сума_податку = ?, До_виплати = ?
            WHERE ID_нарахування = ?`,
            [
                payroll.getEmployeeId(),
                tax.getId(),
                payroll.getMonth(),
                payroll.getYear(),
                payroll.getBaseSalary(),
                payroll.getBonus(),
                payroll.getTaxRate(),
                payroll.getTaxAmount(),
                payroll.getNetSalary(),
                id
            ]
        );
        if (res.changes === 0) {
            throw new Error('Запис нарахування для оновлення не знайдено!');
        }
        return { ...payroll.toJSON(), ID_податку: tax.getId() };
    }

    /**
     * Видаляє запис нарахування зарплати.
     * @param {number} id - ID нарахування.
     * @returns {Promise<void>}
     */
    async deletePayroll(id) {
        const res = await this.#run('DELETE FROM Нарахування_зарплати WHERE ID_нарахування = ?;', [id]);
        if (res.changes === 0) {
            throw new Error('Запис нарахування для видалення не знайдено!');
        }
    }

    /**
     * Формує підсумкову статистичну інформацію по підприємству.
     * Використовує колекцію Set для підрахунку унікальних посад.
     * @returns {Promise<Object>} Об'єкт зі статистикою.
     */
    async getSummary() {
        const employees = await this.#all('SELECT * FROM Співробітники;');
        const payrolls = await this.#all('SELECT * FROM Нарахування_зарплати;');

        const uniquePositions = new Set(employees.map((e) => e.Посада));
        const totalBaseSalary = employees.reduce((sum, e) => sum + Number(e.Оклад), 0);
        const totalPaidNet = payrolls.reduce((sum, p) => sum + Number(p.До_виплати), 0);
        const totalTaxesPaid = payrolls.reduce((sum, p) => sum + Number(p.Сума_податку), 0);

        return {
            totalEmployees: employees.length,
            uniquePositionsCount: uniquePositions.size,
            totalBaseSalary: Math.round(totalBaseSalary * 100) / 100,
            totalPayrollsCount: payrolls.length,
            totalPaidNet: Math.round(totalPaidNet * 100) / 100,
            totalTaxesPaid: Math.round(totalTaxesPaid * 100) / 100
        };
    }

    /**
     * Повертає потік читання файлу бази даних (для збереження/експорту файлу БД).
     * @returns {fs.ReadStream} Потік читання файлу.
     */
    createDatabaseReadStream() {
        if (!fs.existsSync(this.#dbPath)) {
            throw new Error('Файл бази даних не знайдено на диску!');
        }
        return fs.createReadStream(this.#dbPath);
    }

    /**
     * Імпортує файл бази даних за допомогою файлових потоків (відкриття файлу БД).
     * @param {string} uploadedFilePath - Тимчасовий шлях завантаженого файлу.
     * @returns {Promise<void>}
     */
    async importDatabaseFromFile(uploadedFilePath) {
        await this.close();
        await new Promise((resolve, reject) => {
            const readStream = fs.createReadStream(uploadedFilePath);
            const writeStream = fs.createWriteStream(this.#dbPath);
            readStream.on('error', reject);
            writeStream.on('error', reject);
            writeStream.on('finish', resolve);
            readStream.pipe(writeStream);
        });
        fs.unlink(uploadedFilePath, () => {});
        await this.init();
    }

    /**
     * Закриває з'єднання з базою даних.
     * @returns {Promise<void>}
     */
    close() {
        return new Promise((resolve) => {
            if (!this.#db) return resolve();
            this.#db.close(() => {
                this.#db = null;
                resolve();
            });
        });
    }
}

module.exports = DatabaseManager;