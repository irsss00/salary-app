/**
 * Клієнтський контролер веб-застосунку для обліку та нарахування зарплати.
 */
class PayrollClientApp {
    constructor() {
        this.activeTab = 'employees';
        this.employees = [];
        this.taxes = [];
        this.payrolls = [];
        this.initEventListeners();
        this.loadAllData();
    }

    /**
     * Відображає стандартне модальне повідомлення (інформація або помилка).
     * @param {string} title - Заголовок вікна.
     * @param {string} message - Текст повідомлення.
     * @param {'info'|'error'|'warning'} [type='info'] - Тип повідомлення.
     * @returns {Promise<void>}
     */
    showAlert(title, message, type = 'info') {
        return new Promise((resolve) => {
            const backdrop = document.getElementById('messageModalBackdrop');
            const header = document.getElementById('msgModalHeader');
            const titleEl = document.getElementById('msgModalTitle');
            const iconEl = document.getElementById('msgModalIcon');
            const textEl = document.getElementById('msgModalText');
            const footerEl = document.getElementById('msgModalFooter');

            header.className = 'modal-header' + (type === 'error' ? ' error' : type === 'warning' ? ' warning' : '');
            titleEl.textContent = title;
            iconEl.textContent = type === 'error' ? '❌' : type === 'warning' ? '⚠️' : 'ℹ️';
            textEl.textContent = message;

            footerEl.innerHTML = '<button type="button" class="btn btn-primary" id="msgOkBtn">ОК</button>';
            backdrop.classList.add('open');

            const close = () => {
                backdrop.classList.remove('open');
                resolve();
            };

            document.getElementById('msgOkBtn').onclick = close;
            document.getElementById('msgCloseX').onclick = close;
        });
    }

    /**
     * Відображає модальне діалогове вікно підтвердження видалення.
     * @param {string} message - Текст запитання.
     * @returns {Promise<boolean>} true, якщо користувач підтвердив дію.
     */
    showConfirm(message) {
        return new Promise((resolve) => {
            const backdrop = document.getElementById('messageModalBackdrop');
            const header = document.getElementById('msgModalHeader');
            const titleEl = document.getElementById('msgModalTitle');
            const iconEl = document.getElementById('msgModalIcon');
            const textEl = document.getElementById('msgModalText');
            const footerEl = document.getElementById('msgModalFooter');

            header.className = 'modal-header warning';
            titleEl.textContent = 'Підтвердження дії';
            iconEl.textContent = '⚠️';
            textEl.textContent = message;

            footerEl.innerHTML = `
                <button type="button" class="btn btn-secondary" id="confirmCancelBtn">Скасувати</button>
                <button type="button" class="btn btn-delete" id="confirmYesBtn">Так, видалити</button>
            `;
            backdrop.classList.add('open');

            const finish = (result) => {
                backdrop.classList.remove('open');
                resolve(result);
            };

            document.getElementById('confirmYesBtn').onclick = () => finish(true);
            document.getElementById('confirmCancelBtn').onclick = () => finish(false);
            document.getElementById('msgCloseX').onclick = () => finish(false);
        });
    }

    /**
     * Ініціалізує всі обробники подій інтерфейсу та гарячих клавіш.
     */
    initEventListeners() {
        // Перемикання вкладок
        document.querySelectorAll('.tab-btn').forEach((btn) => {
            btn.addEventListener('click', () => this.switchTab(btn.dataset.tab));
        });

        // Закриття модальних вікон
        document.querySelectorAll('[data-close-modal]').forEach((btn) => {
            btn.addEventListener('click', () => {
                document.getElementById(btn.dataset.closeModal).classList.remove('open');
            });
        });

        // Кнопки відкриття БД та збереження БД (панель інструментів)
        const triggerOpenDb = () => document.getElementById('dbFileInput').click();
        const triggerSaveDb = () => {
            window.location.href = '/api/database/export';
        };

        document.getElementById('toolOpenDb').addEventListener('click', triggerOpenDb);
        document.getElementById('toolSaveDb').addEventListener('click', triggerSaveDb);

        document.getElementById('dbFileInput').addEventListener('change', async (e) => {
            const file = e.target.files[0];
            if (!file) return;
            const formData = new FormData();
            formData.append('dbFile', file);
            try {
                const res = await fetch('/api/database/import', { method: 'POST', body: formData });
                const data = await res.json();
                if (!data.success) throw new Error(data.message);
                await this.loadAllData();
                await this.showAlert('Успіх', data.message, 'info');
            } catch (err) {
                await this.showAlert('Помилка відкриття БД', err.message, 'error');
            } finally {
                e.target.value = '';
            }
        });

        // Кнопка "Додати запис" на панелі інструментів
        const triggerAdd = () => {
            if (this.activeTab === 'payroll') {
                this.openPayrollModal();
            } else {
                this.switchTab('employees');
                this.openEmployeeModal();
            }
        };
        document.getElementById('toolAdd').addEventListener('click', triggerAdd);

        // Очищення бази даних (співробітники та нарахування)
        const triggerClearDb = async () => {
            const confirmed = await this.showConfirm(
                'Ви впевнені, що хочете видалити всіх співробітників і всі нарахування зарплати? Довідник податків залишиться без змін.'
            );
            if (!confirmed) return;

            try {
                const res = await fetch('/api/database/clear', { method: 'POST' });
                const data = await res.json();
                if (!data.success) throw new Error(data.message);
                await this.loadAllData();
                await this.showAlert('Успішно', data.message, 'info');
            } catch (err) {
                await this.showAlert('Помилка очищення БД', err.message, 'error');
            }
        };
        document.getElementById('toolClearDb').addEventListener('click', triggerClearDb);

        // Вікно "Про програму"
        const openAbout = () => document.getElementById('aboutModalBackdrop').classList.add('open');
        document.getElementById('toolAbout').addEventListener('click', openAbout);

        // Пошук без урахування регістру
        document.getElementById('searchEmployeeInput').addEventListener('input', (e) => {
            this.loadEmployees(e.target.value);
        });
        document.getElementById('clearEmpSearch').addEventListener('click', () => {
            document.getElementById('searchEmployeeInput').value = '';
            this.loadEmployees('');
        });

        document.getElementById('searchPayrollInput').addEventListener('input', (e) => {
            this.loadPayrolls(e.target.value);
        });
        document.getElementById('clearPaySearch').addEventListener('click', () => {
            document.getElementById('searchPayrollInput').value = '';
            this.loadPayrolls('');
        });

        // Форма співробітника
        document.getElementById('btnOpenAddEmployee').addEventListener('click', () => this.openEmployeeModal());
        document.getElementById('employeeForm').addEventListener('submit', (e) => this.handleSaveEmployee(e));

        // Форма нарахування зарплати
        document.getElementById('btnOpenAddPayroll').addEventListener('click', () => this.openPayrollModal());
        document.getElementById('payrollForm').addEventListener('submit', (e) => this.handleSavePayroll(e));

        // Живий перерахунок у формі нарахування зарплати
        document.getElementById('payEmployeeSelect').addEventListener('change', (e) => {
            const emp = this.employees.find((item) => item.ID_співробітника === Number(e.target.value));
            document.getElementById('payBaseSalary').value = emp ? emp.Оклад : '';
            this.updatePayrollPreview();
        });
        document.getElementById('payBonus').addEventListener('input', () => this.updatePayrollPreview());
        document.getElementById('payTaxSelect').addEventListener('change', () => this.updatePayrollPreview());

        // Швидкі дії за комбінаціями Alt + якась латинська клавіша
        document.addEventListener('keydown', (e) => {
            if (!e.altKey || e.ctrlKey || e.metaKey) return;

            if (e.code === 'KeyL') {
                e.preventDefault();
                triggerAdd();
            } else if (e.code === 'KeyO') {
                e.preventDefault();
                triggerOpenDb();
            } else if (e.code === 'KeyS') {
                e.preventDefault();
                triggerSaveDb();
            } else if (e.code === 'KeyH') {
                e.preventDefault();
                openAbout();
            }
        });
    }

    /**
     * Перемикає активну вкладку меню.
     * @param {string} tabName - Назва вкладки ('employees' | 'payroll' | 'taxes').
     */
    switchTab(tabName) {
        this.activeTab = tabName;
        document.querySelectorAll('.tab-btn').forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.tab === tabName);
        });
        document.querySelectorAll('.tab-content').forEach((sec) => {
            sec.classList.toggle('active', sec.id === `tab-${tabName}`);
        });
    }

    /**
     * Завантажує всі дані з сервера.
     */
    async loadAllData() {
        await Promise.all([
            this.loadEmployees(document.getElementById('searchEmployeeInput').value),
            this.loadTaxes(),
            this.loadPayrolls(document.getElementById('searchPayrollInput').value),
            this.loadSummary()
        ]);
    }

    /**
     * Завантажує та відображає список співробітників.
     * @param {string} [search=''] - Рядок пошуку.
     */
    async loadEmployees(search = '') {
        const res = await fetch(`/api/employees?search=${encodeURIComponent(search)}`);
        const json = await res.json();
        if (!json.success) return;
        this.employees = json.data;

        const tbody = document.getElementById('employeesTableBody');
        if (this.employees.length === 0) {
            tbody.innerHTML = '<tr><td colspan="11" class="empty-msg">Записів не знайдено.</td></tr>';
            return;
        }

        // Замість реального ID з БД показуємо порядковий номер рядка
        tbody.innerHTML = this.employees.map((emp, index) => {
            const middleNameDisplay = emp.По_батькові ? this.escapeHtml(emp.По_батькові) : '—';
            return `
            <tr>
                <td>${index + 1}</td>
                <td>${this.escapeHtml(emp.Прізвище)}</td>
                <td>${this.escapeHtml(emp["Ім'я"])}</td>
                <td>${middleNameDisplay}</td>
                <td>${this.escapeHtml(emp.Дата_народження)}</td>
                <td>${this.escapeHtml(emp.Телефон)}</td>
                <td>${this.escapeHtml(emp.Email)}</td>
                <td>${this.escapeHtml(emp.Дата_прийняття)}</td>
                <td>${this.escapeHtml(emp.Посада)}</td>
                <td><strong>${Number(emp.Оклад).toFixed(2)}</strong></td>
                <td>
                    <button class="btn btn-edit" onclick="app.openEmployeeModal(${emp.ID_співробітника})">Змінити</button>
                    <button class="btn btn-delete" onclick="app.deleteEmployee(${emp.ID_співробітника})">Видалити</button>
                </td>
            </tr>
        `;
        }).join('');
    }

    /**
     * Завантажує незмінювану таблицю податків.
     */
    async loadTaxes() {
        const res = await fetch('/api/taxes');
        const json = await res.json();
        if (!json.success) return;
        this.taxes = json.data;

        const tbody = document.getElementById('taxesTableBody');
        tbody.innerHTML = this.taxes.map((tax, index) => `
            <tr>
                <td>${index + 1}</td>
                <td><strong>${this.escapeHtml(tax.Назва_податку)}</strong></td>
                <td>${Number(tax.Відсоток).toFixed(2)}%</td>
                <td>${this.escapeHtml(tax.Опис)}</td>
            </tr>
        `).join('');
    }

    /**
     * Завантажує та відображає таблицю нарахувань зарплати.
     * @param {string} [search=''] - Рядок пошуку.
     */
    async loadPayrolls(search = '') {
        const res = await fetch(`/api/payrolls?search=${encodeURIComponent(search)}`);
        const json = await res.json();
        if (!json.success) return;
        this.payrolls = json.data;

        const tbody = document.getElementById('payrollTableBody');
        if (this.payrolls.length === 0) {
            tbody.innerHTML = '<tr><td colspan="11" class="empty-msg">Записів нарахування зарплати немає.</td></tr>';
            return;
        }

        tbody.innerHTML = this.payrolls.map((p, index) => `
            <tr>
                <td>${index + 1}</td>
                <td>${this.escapeHtml([p.Прізвище, p["Ім'я"], p.По_батькові].filter(Boolean).join(' '))}</td>
                <td>${this.escapeHtml(p.Посада)}</td>
                <td>${this.escapeHtml(p.Місяць)}</td>
                <td>${p.Рік}</td>
                <td>${Number(p.Оклад).toFixed(2)}</td>
                <td>${Number(p.Премія).toFixed(2)}</td>
                <td>${Number(p.Відсоток_податку).toFixed(2)}%</td>
                <td>${Number(p.Сума_податку).toFixed(2)}</td>
                <td><strong>${Number(p.До_виплати).toFixed(2)}</strong></td>
                <td>
                    <button class="btn btn-edit" onclick="app.openPayrollModal(${p.ID_нарахування})">Змінити</button>
                    <button class="btn btn-delete" onclick="app.deletePayroll(${p.ID_нарахування})">Видалити</button>
                </td>
            </tr>
        `).join('');
    }

    /**
     * Оновлює панель підсумкової інформації.
     */
    async loadSummary() {
        const res = await fetch('/api/summary');
        const json = await res.json();
        if (!json.success) return;
        const s = json.data;

        document.getElementById('sumEmployees').textContent = s.totalEmployees;
        document.getElementById('sumPositions').textContent = s.uniquePositionsCount;
        document.getElementById('sumBaseSalary').textContent = `${s.totalBaseSalary.toFixed(2)} грн`;
        document.getElementById('sumPayrolls').textContent = s.totalPayrollsCount;
        document.getElementById('sumTaxes').textContent = `${s.totalTaxesPaid.toFixed(2)} грн`;
        document.getElementById('sumNetSalary').textContent = `${s.totalPaidNet.toFixed(2)} грн`;
    }

    /**
     * Відкриває модальне вікно додавання або редагування співробітника.
     * @param {number|null} [id=null] - ID співробітника для редагування або null для нового.
     */
    openEmployeeModal(id = null) {
        const form = document.getElementById('employeeForm');
        form.reset();
        document.getElementById('empId').value = id || '';
        document.getElementById('empModalTitle').textContent = id
            ? 'Редагувати дані співробітника'
            : 'Додати нового співробітника';

        if (id) {
            const emp = this.employees.find((e) => e.ID_співробітника === id);
            if (emp) {
                document.getElementById('empLastName').value = emp.Прізвище;
                document.getElementById('empFirstName').value = emp["Ім'я"];
                document.getElementById('empMiddleName').value = emp.По_батькові;
                document.getElementById('empBirthDate').value = emp.Дата_народження;
                document.getElementById('empPhone').value = emp.Телефон;
                document.getElementById('empEmail').value = emp.Email;
                document.getElementById('empHireDate').value = emp.Дата_прийняття;
                document.getElementById('empPosition').value = emp.Посада;
                document.getElementById('empSalary').value = emp.Оклад;
            }
        }

        document.getElementById('employeeModalBackdrop').classList.add('open');
    }

    /**
     * Зберігає нового або оновленого співробітника з перевіркою полів.
     * @param {Event} e - Подія відправки форми.
     */
    async handleSaveEmployee(e) {
        e.preventDefault();
        const id = document.getElementById('empId').value;
        const payload = {
            lastName: document.getElementById('empLastName').value,
            firstName: document.getElementById('empFirstName').value,
            middleName: document.getElementById('empMiddleName').value,
            birthDate: document.getElementById('empBirthDate').value,
            phone: document.getElementById('empPhone').value,
            email: document.getElementById('empEmail').value,
            hireDate: document.getElementById('empHireDate').value,
            position: document.getElementById('empPosition').value,
            salary: document.getElementById('empSalary').value
        };

        const MAX_SALARY = 10000000;
        const salaryNum = Number(String(payload.salary).trim().replace(',', '.'));
        if (!Number.isFinite(salaryNum) || salaryNum <= 0 || salaryNum > MAX_SALARY) {
            await this.showAlert(
                'Помилка введення даних',
                `Оклад має бути в межах від 0.01 до ${MAX_SALARY.toLocaleString('uk-UA')} грн!`,
                'error'
            );
            return;
        }

        try {
            const url = id ? `/api/employees/${id}` : '/api/employees';
            const method = id ? 'PUT' : 'POST';
            const res = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const json = await res.json();
            if (!json.success) {
                throw new Error(json.message);
            }

            document.getElementById('employeeModalBackdrop').classList.remove('open');
            await this.loadAllData();
            await this.showAlert('Успішно', json.message, 'info');
        } catch (err) {
            await this.showAlert('Помилка введення даних', err.message, 'error');
        }
    }

    /**
     * Видаляє співробітника після підтвердження користувачем.
     * @param {number} id - ID співробітника.
     */
    async deleteEmployee(id) {
        const confirmed = await this.showConfirm('Ви впевнені, що хочете видалити цей запис?');
        if (!confirmed) return;

        try {
            const res = await fetch(`/api/employees/${id}`, { method: 'DELETE' });
            const json = await res.json();
            if (!json.success) throw new Error(json.message);
            await this.loadAllData();
            await this.showAlert('Видалено', json.message, 'info');
        } catch (err) {
            await this.showAlert('Помилка видалення', err.message, 'error');
        }
    }

    /**
     * Відкриває модальне вікно нарахування або редагування зарплати.
     * @param {number|null} [id=null] - ID запису нарахування.
     */
    async openPayrollModal(id = null) {
        if (this.employees.length === 0) {
            await this.showAlert(
                'Увага',
                'Спочатку додайте хоча б одного співробітника у вкладці «Співробітники»!',
                'warning'
            );
            return;
        }

        document.getElementById('payrollForm').reset();

        const empSelect = document.getElementById('payEmployeeSelect');
        empSelect.innerHTML = '<option value="">-- Оберіть співробітника --</option>' +
            this.employees.map((e) =>
                `<option value="${e.ID_співробітника}">${this.escapeHtml(e.Прізвище)} ${this.escapeHtml(e["Ім'я"])} (${this.escapeHtml(e.Посада)})</option>`
            ).join('');

        const taxSelect = document.getElementById('payTaxSelect');
        taxSelect.innerHTML = this.taxes.map((t) =>
            `<option value="${t.ID_податку}">${this.escapeHtml(t.Назва_податку)} — ${t.Відсоток}%</option>`
        ).join('');

        document.getElementById('payId').value = id || '';
        document.getElementById('payModalTitle').textContent = id
            ? 'Редагувати нарахування зарплати'
            : 'Нарахування зарплати співробітнику';

        if (id) {
            const rec = this.payrolls.find((p) => p.ID_нарахування === id);
            if (rec) {
                empSelect.value = rec.ID_співробітника;
                document.getElementById('payMonth').value = rec.Місяць;
                document.getElementById('payYear').value = rec.Рік;
                document.getElementById('payBaseSalary').value = rec.Оклад;
                document.getElementById('payBonus').value = rec.Премія;
                if (rec.ID_податку) {
                    taxSelect.value = rec.ID_податку;
                } else {
                    const matchedTax = this.taxes.find((t) => Number(t.Відсоток) === Number(rec.Відсоток_податку));
                    if (matchedTax) taxSelect.value = matchedTax.ID_податку;
                }
            }
        }

        this.updatePayrollPreview();
        document.getElementById('payrollModalBackdrop').classList.add('open');
    }

    /**
     * Оновлює попередній розрахунок зарплати в модальному вікні.
     */
    updatePayrollPreview() {
        const base = Number(document.getElementById('payBaseSalary').value) || 0;
        const bonus = Number(document.getElementById('payBonus').value) || 0;
        const selectedTaxId = Number(document.getElementById('payTaxSelect').value);
        const selectedTax = this.taxes.find((t) => Number(t.ID_податку) === selectedTaxId);
        const rate = selectedTax ? Number(selectedTax.Відсоток) : 0;

        const gross = base + bonus;
        const tax = Math.round((gross * rate / 100) * 100) / 100;
        const net = Math.round((gross - tax) * 100) / 100;

        document.getElementById('prevGross').textContent = `${gross.toFixed(2)} грн`;
        document.getElementById('prevTax').textContent = `${tax.toFixed(2)} грн`;
        document.getElementById('prevNet').textContent = `${net.toFixed(2)} грн`;
    }

    /**
     * Зберігає нарахування зарплати в БД.
     * @param {Event} e - Подія форми.
     */
    async handleSavePayroll(e) {
        e.preventDefault();
        const id = document.getElementById('payId').value;
        const selectedTaxId = document.getElementById('payTaxSelect').value;
        const selectedTax = this.taxes.find((t) => Number(t.ID_податку) === Number(selectedTaxId));

        const payload = {
            employeeId: document.getElementById('payEmployeeSelect').value,
            taxId: selectedTaxId,
            month: document.getElementById('payMonth').value,
            year: document.getElementById('payYear').value,
            baseSalary: document.getElementById('payBaseSalary').value,
            bonus: document.getElementById('payBonus').value,
            taxRate: selectedTax ? selectedTax.Відсоток : ''
        };

        const MAX_AMOUNT = 10000000;
        const bonusNum = Number(String(payload.bonus).trim().replace(',', '.'));
        if (!Number.isFinite(bonusNum) || bonusNum < 0 || bonusNum > MAX_AMOUNT) {
            await this.showAlert(
                'Помилка нарахування',
                `Премія має бути в межах від 0 до ${MAX_AMOUNT.toLocaleString('uk-UA')} грн!`,
                'error'
            );
            return;
        }

        try {
            const url = id ? `/api/payrolls/${id}` : '/api/payrolls';
            const method = id ? 'PUT' : 'POST';
            const res = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const json = await res.json();
            if (!json.success) throw new Error(json.message);

            document.getElementById('payrollModalBackdrop').classList.remove('open');
            await this.loadAllData();
            await this.showAlert('Успішно', json.message, 'info');
        } catch (err) {
            await this.showAlert('Помилка нарахування', err.message, 'error');
        }
    }

    /**
     * Видаляє запис нарахування зарплати після підтвердження.
     * @param {number} id - ID нарахування.
     */
    async deletePayroll(id) {
        const confirmed = await this.showConfirm('Ви впевнені, що хочете видалити цей запис?');
        if (!confirmed) return;

        try {
            const res = await fetch(`/api/payrolls/${id}`, { method: 'DELETE' });
            const json = await res.json();
            if (!json.success) throw new Error(json.message);
            await this.loadAllData();
            await this.showAlert('Видалено', json.message, 'info');
        } catch (err) {
            await this.showAlert('Помилка видалення', err.message, 'error');
        }
    }

    /**
     * Захист від XSS при виведенні тексту в таблицю.
     * @param {string} str - Вхідний рядок.
     * @returns {string} Екранований рядок.
     */
    escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;'.replace(/&#39;/g, '&#39;'));
    }
}

const app = new PayrollClientApp();