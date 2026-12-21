const dateInput = document.getElementById("data");
const container = document.getElementById("horarios");

function gerarHorarios(dia) {

    let horarios = [];

    // SEGUNDA A SEXTA
    if (dia >= 1 && dia <= 5) {

        for (let h = 10; h < 19; h++) {
            for (let m of [0, 30]) {

                if (h === 12 && m === 30) continue;

                horarios.push(`${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`);
            }
        }
    }

    // SABADO
    if (dia === 6) {

        for (let h = 14; h < 19; h++) {
            for (let m of [0, 30]) {

                horarios.push(`${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`);
            }
        }
    }

    return horarios;
}

// quando escolher data
dateInput.addEventListener("change", async () => {

    const data = dateInput.value;

    const dia = new Date(data + "T12:00:00").getDay();

    const horarios = gerarHorarios(dia);

    const doc = await db.collection("bloqueios").doc(data).get();

    let bloqueados = doc.exists ? doc.data().bloqueados || [] : [];

    container.innerHTML = "";

    horarios.forEach(h => {

        const checked = bloqueados.includes(h) ? "checked" : "";

        container.innerHTML += `
            <label>
                <input type="checkbox" value="${h}" ${checked}>
                ${h}
            </label><br>
        `;
    });
});

// salvar bloqueios
async function salvar() {

    const data = dateInput.value;

    const checkboxes = document.querySelectorAll("#horarios input");

    let bloqueados = [];

    checkboxes.forEach(cb => {
        if (cb.checked) bloqueados.push(cb.value);
    });

    await db.collection("bloqueios").doc(data).set({
        bloqueados
    });

    alert("Salvo com sucesso!");
}