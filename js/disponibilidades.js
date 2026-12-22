
const dateInput = document.getElementById("data");
const container = document.getElementById("horarios");

function gerarHorarios(dia) {

    let horarios = [];

    // SEGUNDA A SÁBADO
    if (dia >= 1 && dia <= 6) {

        for (let h = 10; h < 19; h++) {
            for (let m of [0, 30]) {

                if (h === 12 && m === 30) continue;

                horarios.push(
                    `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`
                );
            }
        }
    }

    return horarios;
}

// QUANDO ESCOLHER DATA
dateInput.addEventListener("change", async () => {

    const data = dateInput.value;

    if (!data) return;

    const dia = new Date(data + "T12:00:00").getDay();

    container.innerHTML = "";

    if (dia === 0) {
        container.innerHTML = "Não atendemos aos domingos.";
        return;
    }

    try {

        const horarios = gerarHorarios(dia);

        const doc = await db
            .collection("bloqueios")
            .doc(data)
            .get();

        let bloqueados = doc.exists
            ? doc.data().bloqueados || []
            : [];

        horarios.forEach(h => {

            const checked = bloqueados.includes(h) ? "checked" : "";

            container.innerHTML += `
                <label>
                    <input type="checkbox" value="${h}" ${checked}>
                    ${h}
                </label><br>
            `;
        });

    } catch (erro) {
        console.error("Erro ao carregar disponibilidades:", erro);
        container.innerHTML = "Erro ao carregar horários.";
    }
});

// SALVAR BLOQUEIOS
async function salvar() {

    const data = dateInput.value;

    if (!data) {
        alert("Selecione uma data primeiro.");
        return;
    }

    const checkboxes = document.querySelectorAll("#horarios input");

    let bloqueados = [];

    checkboxes.forEach(cb => {
        if (cb.checked) {
            bloqueados.push(cb.value);
        }
    });

    try {

        await db.collection("bloqueios").doc(data).set({
            bloqueados
        });

        alert("Salvo com sucesso!");

    } catch (erro) {
        console.error("Erro ao salvar bloqueios:", erro);
        alert("Não foi possível salvar os bloqueios.");
    }
}
