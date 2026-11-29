/**
 * Клас, що представляє сутність податку (таблиця "Податки").
 */
class Tax {
    #id;
    #name;
    #rate;
    #description;

    /**
     * Створює екземпляр податку.
     * @param {Object} data - Дані про податок.
     * @param {number} data.id - Унікальний ідентифікатор податку.
     * @param {string} data.name - Назва податку.
     * @param {number} data.rate - Ставка податку у відсотках.
     * @param {string} data.description - Опис податку.
     */
    constructor({ id, name, rate, description }) {
        this.#id = id;
        this.#name = name;
        this.#rate = Number(rate);
        this.#description = description || '';
    }

    /** @returns {number} Ідентифікатор податку. */
    getId() { return this.#id; }

    /** @returns {string} Назва податку. */
    getName() { return this.#name; }

    /** @returns {number} Ставка податку (%). */
    getRate() { return this.#rate; }

    /** @returns {string} Опис податку. */
    getDescription() { return this.#description; }

    /**
     * Повертає об'єкт податку для конвертування.
     * @returns {Object} Дані податку.
     */
    toJSON() {
        return {
            ID_податку: this.#id,
            Назва_податку: this.#name,
            Відсоток: this.#rate,
            Опис: this.#description
        };
    }
}

module.exports = Tax;