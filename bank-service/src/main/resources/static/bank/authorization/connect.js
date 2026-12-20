// Keep autofill hints and state local to the bank origin.
const login = document.getElementById("bank-login");
if (login) {
    const fields = [login.elements.username, login.elements.password];
    const clear = login.querySelector(".clear");
    function resetLogin() {
        for (const field of fields) {
            field.value = "";
            field.readOnly = document.activeElement !== field;
        }
    }
    for (const field of fields) {
        field.addEventListener("focus", () => { field.readOnly = false; });
    }
    login.addEventListener("submit", event => {
        for (const field of fields) field.readOnly = false;
        if (!login.reportValidity()) event.preventDefault();
    });
    clear.hidden = false;
    clear.addEventListener("click", () => {
        resetLogin();
        fields[0].focus();
    });
    resetLogin();
    window.addEventListener("pageshow", event => {
        if (event.persisted || !login.contains(document.activeElement)) resetLogin();
    });
}
