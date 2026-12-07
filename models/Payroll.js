/**
 * Клас, що представляє запис про нарахування заробітної плати.
 * Виконує перевірку коректності даних та автоматичний розрахунок податку і суми до виплати.
 */
class Payroll {
    #id;
    #employeeId;
    #taxId;
    #month;
    #year;
    #baseSalary;
    #bonus;
    #taxRate;
    #taxAmount;
    #netSalary;

    /**
     * Створює екземпляр нарахування зарплати.
     * @param {Object} data - Вхідні дані нарахування.
     * @param {number|null} [data.id=null] - Унікальний ідентифікатор нарахування.
     * @param {number} data.employeeId - Ідентифікатор співробітника.
     * @param {number} data.taxId - Ідентифікатор податкової ставки.
     * @param {string} data.month - Місяць нарахування.
     * @param {number} data.year - Рік нарахування.
     * @param {number} data.baseSalary - Оклад на момент нарахування.
     * @param {number} data.bonus - Сума премії.
     * @param {number} data.taxRate - Застосована ставка податку (%).
     * @throws {Error} Якщо дані некоректні, від'ємні або вказано майбутній період.
     */
    constructor(data) {
        this.#id = data.id || null;
        this.setEmployeeId(data.employeeId);
        this.setTaxId(data.taxId ?? data.tax_id);
        this.setMonth(data.month);
        this.setYear(data.year);
        this.setBaseSalary(data.baseSalary);
        this.setBonus(data.bonus);
        this.setTaxRate(data.taxRate);
        this.calculate();
    }

    /**
     * Перевіряє, щоб обраний місяць та рік нарахування не були в майбутньому.
     * @throws {Error} Якщо обраний період ще не настав.
     */
    #validateNotFuturePeriod() {
        if (!this.#month || !this.#year) return;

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

        const selectedMonthIndex = monthsMap[this.#month];
        if (selectedMonthIndex === undefined) {
            throw new Error('Обрано некоректний місяць нарахування!');
        }

        const now = new Date();
        const currentYear = now.getFullYear();
        const currentMonthIndex = now.getMonth();

        if (this.#year > currentYear || (this.#year === currentYear && selectedMonthIndex > currentMonthIndex)) {
            throw new Error(`Неможливо нарахувати зарплату за майбутній період (${this.#month} ${this.#year} р.)!`);
        }
    }

    /**
     * Встановлює ID співробітника.
     * @param {number|string} value - ID співробітника.
     * @throws {Error} Якщо співробітник не обраний.
     */
    setEmployeeId(value) {
        const id = Number(value);
        if (!id || isNaN(id)) {
            throw new Error('Потрібно обрати співробітника зі списку!');
        }
        this.#employeeId = id;
    }

    /**
     * Встановлює ID податку.
     * @param {number|string} value - ID податкової ставки.
     * @throws {Error} Якщо податок не обраний.
     */
    setTaxId(value) {
        const id = Number(value);
        if (!id || isNaN(id)) {
            throw new Error('Потрібно обрати податкову ставку зі списку!');
        }
        this.#taxId = id;
    }

    /**
     * Встановлює та перевіряє місяць нарахування.
     * @param {string} value - Назва місяця.
     * @throws {Error} Якщо місяць порожній або період ще не настав.
     */
    setMonth(value) {
        if (!value || !String(value).trim()) {
            throw new Error('Поле "Місяць" не має бути порожнім!');
        }
        this.#month = String(value).trim();
        this.#validateNotFuturePeriod();
    }

    /**
     * Встановлює рік нарахування та перевіряє, щоб період не був у майбутньому.
     * @param {number|string} value - Рік.
     * @throws {Error} Якщо рік некоректний або період ще не настав.
     */
    setYear(value) {
        const y = Number(value);
        if (!y || isNaN(y) || y < 2000 || y > 2100) {
            throw new Error('Поле "Рік" має бути коректним числом (2000–2100)!');
        }
        this.#year = y;
        this.#validateNotFuturePeriod();
    }

    /**
     * Встановлює оклад.
     * @param {number|string} value - Оклад.
     * @throws {Error} Якщо оклад некоректний.
     */
    setBaseSalary(value) {
        const s = Number(value);
        if (isNaN(s) || s <= 0) {
            throw new Error('Поле "Оклад" має бути додатним числом!');
        }

        const MAX_SALARY = 10000000;
        if (s > MAX_SALARY) {
            throw new Error(`Поле "Оклад" не може перевищувати ${MAX_SALARY.toLocaleString('uk-UA')} грн!`);
        }

        this.#baseSalary = Math.round(s * 100) / 100;
    }

    /**
     * Встановлює та перевіряє суму премії.
     * @param {number|string} value - Сума премії.
     * @throws {Error} Якщо поле порожнє, не є коректним числом або менше за 0.
     */
    setBonus(value) {
        if (value === null || value === undefined || String(value).trim() === '') {
            throw new Error('Поле "Премія" не має бути порожнім!');
        }

        const strValue = String(value).trim().replace(',', '.');
        if (!/^[+-]?\d+(\.\d+)?$/.test(strValue)) {
            throw new Error('Поле "Премія" має містити лише числове значення без зайвих символів!');
        }

        const b = Number(strValue);
        if (!Number.isFinite(b)) {
            throw new Error('Поле "Премія" має містити коректне числове значення!');
        }
        if (b < 0) {
            throw new Error('Поле "Премія" не може бути від\'ємним!');
        }

        const MAX_BONUS = 10000000;
        if (b > MAX_BONUS) {
            throw new Error(`Поле "Премія" не може перевищувати ${MAX_BONUS.toLocaleString('uk-UA')} грн!`);
        }

        this.#bonus = Math.round(b * 100) / 100;
    }

    /**
     * Встановлює ставку податку.
     * @param {number|string} value - Відсоток податку.
     * @throws {Error} Якщо відсоток некоректний.
     */
    setTaxRate(value) {
        const t = Number(value);
        if (isNaN(t) || t < 0 || t > 100) {
            throw new Error('Відсоток податку має бути в межах від 0 до 100!');
        }
        this.#taxRate = Math.round(t * 100) / 100;
    }

    /**
     * Виконує обчислення суми податку та кінцевої зарплати до виплати за формулами
     * @returns {void}
     */
    calculate() {
        const totalGross = this.#baseSalary + this.#bonus;
        this.#taxAmount = Math.round((totalGross * this.#taxRate / 100) * 100) / 100;
        this.#netSalary = Math.round((totalGross - this.#taxAmount) * 100) / 100;
    }

    /** @returns {number|null} ID нарахування. */
    getId() { return this.#id; }

    /** @returns {number} ID співробітника. */
    getEmployeeId() { return this.#employeeId; }

    /** @returns {number} ID податку. */
    getTaxId() { return this.#taxId; }

    /** @returns {string} Місяць. */
    getMonth() { return this.#month; }

    /** @returns {number} Рік. */
    getYear() { return this.#year; }

    /** @returns {number} Оклад. */
    getBaseSalary() { return this.#baseSalary; }

    /** @returns {number} Премія. */
    getBonus() { return this.#bonus; }

    /** @returns {number} Відсоток податку. */
    getTaxRate() { return this.#taxRate; }

    /** @returns {number} Сума податку. */
    getTaxAmount() { return this.#taxAmount; }

    /** @returns {number} Сума до виплати. */
    getNetSalary() { return this.#netSalary; }

    /**
     * Перетворює запис нарахування в об'єкт.
     * @returns {Object} Об'єкт із полями таблиці "Нарахування_зарплати".
     */
    toJSON() {
        return {
            ID_нарахування: this.#id,
            ID_співробітника: this.#employeeId,
            ID_податку: this.#taxId,
            Місяць: this.#month,
            Рік: this.#year,
            Оклад: this.#baseSalary,
            Премія: this.#bonus,
            Відсоток_податку: this.#taxRate,
            Сума_податку: this.#taxAmount,
            До_виплати: this.#netSalary
        };
    }
}

module.exports = Payroll;