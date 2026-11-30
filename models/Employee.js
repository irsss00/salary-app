/**
 * Клас, що представляє сутність співробітника підприємства.
 * Забезпечує інкапсуляцію даних та перевірку їх коректності.
 */
class Employee {
    #id;
    #lastName;
    #firstName;
    #middleName;
    #birthDate;
    #phone;
    #email;
    #hireDate;
    #position;
    #salary;

    /**
     * Створює екземпляр співробітника.
     * @param {Object} data - Об'єкт із даними співробітника.
     * @param {number|null} [data.id=null] - Унікальний ідентифікатор співробітника.
     * @param {string} data.lastName - Прізвище співробітника.
     * @param {string} data.firstName - Ім'я співробітника.
     * @param {string} data.middleName - По батькові співробітника.
     * @param {string} data.birthDate - Дата народження (РРРР-ММ-ДД).
     * @param {string} data.phone - Номер телефону.
     * @param {string} data.email - Електронна пошта.
     * @param {string} data.hireDate - Дата працевлаштування (РРРР-ММ-ДД).
     * @param {string} data.position - Посада працівника.
     * @param {number|string} data.salary - Місячний оклад.
     * @throws {Error} Якщо обов'язкові поля порожні або мають некоректний формат.
     */
    constructor(data) {
        this.#id = data.id || null;
        this.setLastName(data.lastName);
        this.setFirstName(data.firstName);
        this.setMiddleName(data.middleName);
        this.setBirthDate(data.birthDate);
        this.setPhone(data.phone);
        this.setEmail(data.email);
        this.setHireDate(data.hireDate);
        this.setPosition(data.position);
        this.setSalary(data.salary);
    }

    /** @returns {number|null} Ідентифікатор співробітника. */
    getId() { return this.#id; }

    /** @returns {string} Прізвище. */
    getLastName() { return this.#lastName; }

    /** @returns {string} Ім'я. */
    getFirstName() { return this.#firstName; }

    /** @returns {string} По батькові. */
    getMiddleName() { return this.#middleName; }

    /** @returns {string} Дата народження. */
    getBirthDate() { return this.#birthDate; }

    /** @returns {string} Номер телефону. */
    getPhone() { return this.#phone; }

    /** @returns {string} Електронна пошта. */
    getEmail() { return this.#email; }

    /** @returns {string} Дата прийняття на роботу. */
    getHireDate() { return this.#hireDate; }

    /** @returns {string} Посада. */
    getPosition() { return this.#position; }

    /** @returns {number} Місячний оклад. */
    getSalary() { return this.#salary; }

    /**
     * Перевіряє коректність прізвища, імені або по батькові.
     * @param {string} value - Вхідне значення.
     * @param {string} fieldLabel - Назва поля для повідомлення про помилку.
     * @param {boolean} [required=true] - Чи є поле обов'язковим.
     * @returns {string} Очищене значення (або порожній рядок, якщо необов'язкове поле не заповнене).
     * @throws {Error} Якщо обов'язкове поле порожнє або значення містить заборонені символи.
     */
    #validateNameField(value, fieldLabel, required = true) {
        const trimmed = value === null || value === undefined ? '' : String(value).trim();
        if (!trimmed) {
            if (required) {
                throw new Error(`Поле "${fieldLabel}" не має бути порожнім!`);
            }
            return '';
        }
        const nameRegex = /^[\p{L}]+(?:-[\p{L}]+)*$/u;
        if (!nameRegex.test(trimmed)) {
            throw new Error(`Поле "${fieldLabel}" може містити лише літери та дефіс!`);
        }
        return trimmed;
    }

    /**
     * Встановлює прізвище співробітника.
     * @param {string} value - Прізвище.
     * @throws {Error} Якщо поле порожнє або містить недопустимі символи.
     */
    setLastName(value) {
        this.#lastName = this.#validateNameField(value, 'Прізвище');
    }

    /**
     * Встановлює ім'я співробітника.
     * @param {string} value - Ім'я.
     * @throws {Error} Якщо поле порожнє або містить недопустимі символи.
     */
    setFirstName(value) {
        this.#firstName = this.#validateNameField(value, "Ім'я");
    }

    /**
     * Встановлює по батькові співробітника (необов'язкове поле, наприклад для іноземців).
     * @param {string} value - По батькові.
     * @throws {Error} Якщо заповнене значення містить недопустимі символи.
     */
    setMiddleName(value) {
        this.#middleName = this.#validateNameField(value, 'По батькові', false);
    }

    /**
     * Встановлює та перевіряє дату народження (не може бути в майбутньому, вік не менше 18 років).
     * @param {string} value - Дата народження у форматі РРРР-ММ-ДД.
     * @throws {Error} Якщо дата порожня, в майбутньому або співробітнику менше 18 років.
     */
    setBirthDate(value) {
        if (!value || !String(value).trim()) {
            throw new Error('Поле "Дата народження" не має бути порожнім!');
        }
        const birth = new Date(value);
        if (isNaN(birth.getTime())) {
            throw new Error('Некоректний формат дати народження!');
        }

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        if (birth > today) {
            throw new Error('Дата народження не може бути в майбутньому!');
        }

        const minAdultDate = new Date(today.getFullYear() - 18, today.getMonth(), today.getDate());
        if (birth > minAdultDate) {
            throw new Error('Співробітнику має бути не менше 18 років!');
        }

        const maxOldDate = new Date(today.getFullYear() - 100, today.getMonth(), today.getDate());
        if (birth < maxOldDate) {
            throw new Error('Вказано некоректний рік народження (вік понад 100 років)!');
        }

        this.#birthDate = String(value).trim();
    }

    /**
     * Встановлює та перевіряє номер телефону.
     * @param {string} value - Номер телефону.
     * @throws {Error} Якщо номер порожній або має неправильний формат.
     */
    setPhone(value) {
        if (!value || !String(value).trim()) {
            throw new Error('Поле "Телефон" не має бути порожнім!');
        }
        const cleaned = String(value).trim().replace(/[\s\-()]/g, '');

        if (cleaned.startsWith('+380')) {
            if (!/^\+380\d{9}$/.test(cleaned)) {
                throw new Error('Український номер телефону має містити рівно 9 цифр після коду країни (+380)!');
            }
        } else if (!/^\+\d{10,15}$/.test(cleaned)) {
            throw new Error('Некоректний номер телефону! Введіть у міжнародному форматі.');
        }

        this.#phone = cleaned;
    }

    /**
     * Встановлює електронну пошту співробітника.
     * @param {string} value - Email.
     * @throws {Error} Якщо email порожній або некоректний.
     */
    setEmail(value) {
        if (!value || !String(value).trim()) {
            throw new Error('Поле "Email" не має бути порожнім!');
        }
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(String(value).trim())) {
            throw new Error('Некоректний формат електронної пошти!');
        }
        this.#email = String(value).trim();
    }

    /**
     * Встановлює та перевіряє дату прийняття на роботу.
     * @param {string} value - Дата прийняття у форматі РРРР-ММ-ДД.
     * @throws {Error} Якщо дата некоректна або співробітнику на момент прийняття було менше 18 років.
     */
    setHireDate(value) {
        if (!value || !String(value).trim()) {
            throw new Error('Поле "Дата прийняття" не має бути порожнім!');
        }
        const hire = new Date(value);
        if (isNaN(hire.getTime())) {
            throw new Error('Некоректний формат дати прийняття на роботу!');
        }

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        if (hire > today) {
            throw new Error('Дата прийняття на роботу не може бути в майбутньому!');
        }

        if (this.#birthDate) {
            const birth = new Date(this.#birthDate);
            if (hire <= birth) {
                throw new Error('Дата прийняття на роботу має бути пізнішою за дату народження!');
            }
            const adultOnHireDate = new Date(birth.getFullYear() + 18, birth.getMonth(), birth.getDate());
            if (hire < adultOnHireDate) {
                throw new Error('На дату прийняття на роботу співробітнику має бути не менше 18 років!');
            }
        }

        this.#hireDate = String(value).trim();
    }

    /**
     * Встановлює посаду співробітника.
     * @param {string} value - Посада.
     * @throws {Error} Якщо посада порожня.
     */
    setPosition(value) {
        if (!value || !String(value).trim()) {
            throw new Error('Поле "Посада" не має бути порожнім!');
        }
        this.#position = String(value).trim();
    }

    /**
     * Встановлює та перевіряє місячний оклад співробітника.
     * @param {number|string} value - Сума окладу.
     * @throws {Error} Якщо оклад порожній, не є числом, від'ємний або дорівнює нулю.
     */
    setSalary(value) {
        if (value === null || value === undefined || String(value).trim() === '') {
            throw new Error('Поле "Оклад" не має бути порожнім!');
        }

        const strValue = String(value).trim().replace(',', '.');
        // Перевіряємо, чи рядок є валідним числом (наприклад, 25000 або 25000.50 або -100)
        if (!/^[+-]?\d+(\.\d+)?$/.test(strValue)) {
            throw new Error('Поле "Оклад" має містити лише числове значення без зайвих символів!');
        }

        const num = Number(strValue);
        if (!Number.isFinite(num)) {
            throw new Error('Поле "Оклад" має містити коректне числове значення!');
        }
        if (num < 0) {
            throw new Error('Оклад не може бути мінусовим!');
        }
        if (num === 0) {
            throw new Error('Оклад має бути більшим за нуль!');
        }

        const MAX_SALARY = 10000000;
        if (num > MAX_SALARY) {
            throw new Error(`Оклад не може перевищувати ${MAX_SALARY.toLocaleString('uk-UA')} грн!`);
        }

        this.#salary = Math.round(num * 100) / 100;
    }

    /**
     * Перетворює екземпляр у звичайний об'єкт для передачі клієнту або запису в БД.
     * @returns {Object} Об'єкт із полями співробітника.
     */
    toJSON() {
        return {
            ID_співробітника: this.#id,
            Прізвище: this.#lastName,
            "Ім'я": this.#firstName,
            По_батькові: this.#middleName,
            Дата_народження: this.#birthDate,
            Телефон: this.#phone,
            Email: this.#email,
            Дата_прийняття: this.#hireDate,
            Посада: this.#position,
            Оклад: this.#salary
        };
    }
}

module.exports = Employee;