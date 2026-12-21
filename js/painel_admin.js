
// ============================
// DATA E HORA
// ============================

const dataHora = document.getElementById("dataHora");

function atualizarDataHora() {
    const agora = new Date();

    const data = agora.toLocaleDateString("pt-BR");
    const hora = agora.toLocaleTimeString("pt-BR", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
    });

    if (dataHora) {
        dataHora.innerText = `Hoje: ${data} • ${hora}`;
    }
}

atualizarDataHora();
setInterval(atualizarDataHora, 1000);


// ============================
// COPIAR LINK
// ============================

function copiarLink() {

    const link = "https://padraopericiamedica.netlify.app/cliente_agendamento";


    navigator.clipboard.writeText(link).then(() => {

        const msg = document.getElementById("notificacao");

        if (!msg) return;

        msg.innerText = "Link copiado!";
        msg.classList.add("ativo");


        setTimeout(() => {

            msg.classList.remove("ativo");
            msg.innerText = "";

        }, 2000);


    }).catch(error => {

        console.error(error);
        alert("Erro ao copiar link");

    });

}


// ============================
// LOGOUT
// ============================
function logout() {
    if (confirm("Deseja realmente sair?")) {
        firebase.auth().signOut().then(() => {
            window.location.href = "login.html";
        });
    }
}


// ============================
// AUTH GUARD CORRIGIDO (IMPORTANTE)
// ============================

let authInitialized = false;
