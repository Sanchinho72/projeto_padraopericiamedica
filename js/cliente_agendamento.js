
// ============================
// ELEMENTOS
// ============================

const dataInput = document.getElementById("dataAgendamento");
const horarioSelect = document.getElementById("horario");
const botao = document.getElementById("btnContinuar");
const telefoneInput = document.getElementById("telefone");
const telefoneParceiroInput = document.getElementById("telefone_parceiro");

let diaBloqueado = false;


// ============================
// NORMALIZAR NOME
// ============================

function normalizarNome(nome) {
    return (nome || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9\s]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}


// ============================
// GERAR PARTES DO NOME
// ============================

function gerarPartesNome(nome) {
    const palavras = normalizarNome(nome).split(" ").filter(Boolean);
    const partes = new Set();

    palavras.forEach(palavra => {
        for (let inicio = 0; inicio < palavra.length; inicio++) {
            for (let fim = inicio + 2; fim <= palavra.length; fim++) {
                partes.add(palavra.substring(inicio, fim));
            }
        }
    });

    return [...partes];
}


// ============================
// ESCAPAR TEXTO HTML
// ============================

function escaparHTML(texto) {
    return String(texto || "").replace(/[&<>"']/g, caractere => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[caractere]);
}


// ============================
// DATA
// ============================

function isDataPassada(dataStr) {
    if (!dataStr) return false;

    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);

    const data = new Date(dataStr + "T00:00:00");
    data.setHours(0, 0, 0, 0);

    return data < hoje;
}


function atualizarMinDate() {
    const hoje = new Date();

    const ano = hoje.getFullYear();
    const mes = String(hoje.getMonth() + 1).padStart(2, "0");
    const dia = String(hoje.getDate()).padStart(2, "0");

    if (dataInput) {
        dataInput.min = `${ano}-${mes}-${dia}`;
    }
}

atualizarMinDate();


function formatarData(data) {
    if (!data) return "Não informada";

    return data.split("-").reverse().join("/");
}


// ============================
// MÁSCARA DE TELEFONE
// ============================

function aplicarMascaraTelefone(input) {
    if (!input) return;

    input.addEventListener("input", function () {
        let valor = this.value.replace(/\D/g, "");

        if (valor.length > 11) {
            valor = valor.substring(0, 11);
        }

        if (valor.length <= 2) {
            valor = valor.replace(/^(\d{0,2})/, "($1");
        } else if (valor.length <= 7) {
            valor = valor.replace(/^(\d{2})(\d+)/, "($1) $2");
        } else {
            valor = valor.replace(
                /^(\d{2})(\d{5})(\d{0,4})/,
                "($1) $2-$3"
            );
        }

        this.value = valor;
    });
}

aplicarMascaraTelefone(telefoneInput);
aplicarMascaraTelefone(telefoneParceiroInput);


// ============================
// GERAR HORÁRIOS
// ============================

function gerarHorarios(dia) {
    let horarios = [];

    // SEGUNDA A SÁBADO
    if (dia >= 1 && dia <= 6) {

        for (let h = 10; h < 19; h++) {
            for (let m of [0, 30]) {

                // INTERVALO DAS 12:30
                if (h === 12 && m === 30) continue;

                horarios.push(
                    `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`
                );
            }
        }
    }

    return horarios;
}


// ============================
// ESCOLHER DATA
// ============================

if (dataInput) {

    dataInput.addEventListener("change", async function () {

        const data = this.value;

        horarioSelect.innerHTML =
            `<option value="">Selecione um horário</option>`;

        diaBloqueado = false;

        botao.disabled = false;
        botao.style.opacity = "1";
        botao.style.cursor = "pointer";

        if (!data) return;

        if (isDataPassada(data)) {
            alert("Data inválida! Escolha uma data futura.");
            this.value = "";
            return;
        }

        const dia = new Date(data + "T12:00:00").getDay();

        // DOMINGO
        if (dia === 0) {

            diaBloqueado = true;

            horarioSelect.innerHTML =
                `<option value="">Não atendemos aos domingos</option>`;

            botao.disabled = true;
            botao.style.opacity = "0.5";
            botao.style.cursor = "not-allowed";

            return;
        }

        let horarios = gerarHorarios(dia);

        try {

            // BUSCAR HORÁRIOS BLOQUEADOS
            const doc = await db
                .collection("bloqueios")
                .doc(data)
                .get();

            let bloqueados = doc.exists
                ? (doc.data().bloqueados || [])
                : [];

            horarios = horarios.filter(
                h => !bloqueados.includes(h)
            );


            // BUSCAR HORÁRIOS OCUPADOS
            const ocupados = await db
                .collection("horariosOcupados")
                .where("data", "==", data)
                .get();

            const listaOcupados = [];

            ocupados.forEach(documento => {
                listaOcupados.push(documento.data().horario);
            });


            // REMOVER HORÁRIOS OCUPADOS
            horarios = horarios.filter(
                h => !listaOcupados.includes(h)
            );


            // MOSTRAR HORÁRIOS DISPONÍVEIS
            horariosSelectLimpar();

            horarios.forEach(h => {
                horarioSelect.innerHTML +=
                    `<option value="${h}">${h}</option>`;
            });


            // NENHUM HORÁRIO DISPONÍVEL
            if (horarios.length === 0) {
                horarioSelect.innerHTML =
                    `<option value="">Não há horários disponíveis</option>`;
            }

        } catch (erro) {

            console.error("Erro ao carregar horários:", erro);

            horarioSelect.innerHTML =
                `<option value="">Erro ao carregar horários</option>`;

            alert("Erro ao carregar horários. Tente novamente.");

        }
    });
}


// ============================
// LIMPAR SELECT DE HORÁRIOS
// ============================

function horariosSelectLimpar() {
    horarioSelect.innerHTML =
        `<option value="">Selecione um horário</option>`;
}


// ============================
// GERAR PDF
// ============================

function baixarComprovantePDF(dados, idAgendamento) {

    if (!window.jspdf || !window.jspdf.jsPDF) {
        alert("Não foi possível carregar o gerador de PDF. Verifique sua conexão e atualize a página.");
        return;
    }

    try {

        const { jsPDF } = window.jspdf;
        const pdf = new jsPDF();

        const margem = 20;
        const largura = 170;
        let y = 25;

        // CABEÇALHO
        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(18);

        pdf.text(
            "COMPROVANTE DE AGENDAMENTO",
            105,
            y,
            { align: "center" }
        );

        y += 12;

        pdf.setFont("helvetica", "normal");
        pdf.setFontSize(11);

        pdf.text(
            "Agendamento realizado com sucesso!",
            105,
            y,
            { align: "center" }
        );

        y += 10;

        pdf.setDrawColor(180, 180, 180);
        pdf.line(margem, y, 190, y);

        y += 15;


        // DADOS DO PACIENTE
        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(13);
        pdf.text("DADOS DO PACIENTE", margem, y);

        y += 10;

        pdf.setFont("helvetica", "normal");
        pdf.setFontSize(11);

        const camposPaciente = [
            `Nome: ${dados.nomePaciente}`,
            `Telefone: ${dados.telefone}`,
            `Finalidade: ${dados.finalidade}`
        ];

        camposPaciente.forEach(texto => {
            const linhas = pdf.splitTextToSize(texto, largura);
            pdf.text(linhas, margem, y);
            y += linhas.length * 7;
        });

        y += 8;


        // DADOS DO ACOMPANHANTE
        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(13);
        pdf.text("DADOS DO ACOMPANHANTE", margem, y);

        y += 10;

        pdf.setFont("helvetica", "normal");
        pdf.setFontSize(11);

        const camposAcompanhante = [
            `Nome: ${dados.nomeParceiro}`,
            `Telefone: ${dados.telefoneParceiro || "Nao informado"}`
        ];

        camposAcompanhante.forEach(texto => {
            const linhas = pdf.splitTextToSize(texto, largura);
            pdf.text(linhas, margem, y);
            y += linhas.length * 7;
        });

        y += 8;


        // DADOS DA CONSULTA
        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(13);
        pdf.text("DADOS DA CONSULTA", margem, y);

        y += 10;

        pdf.setFont("helvetica", "normal");
        pdf.setFontSize(11);

        const camposConsulta = [
            `Data: ${formatarData(dados.dataConsulta)}`,
            `Horario: ${dados.horarioConsulta}`,
            "Status: Agendada",
            "Pagamento: Pendente"
        ];

        camposConsulta.forEach(texto => {
            pdf.text(texto, margem, y);
            y += 8;
        });

        y += 8;

        pdf.setDrawColor(180, 180, 180);
        pdf.line(margem, y, 190, y);

        y += 12;


        // CÓDIGO DE IDENTIFICAÇÃO
        pdf.setFont("helvetica", "bold");
        pdf.text("CODIGO DO AGENDAMENTO:", margem, y);

        y += 8;

        pdf.setFont("helvetica", "normal");

        const codigo = pdf.splitTextToSize(
            idAgendamento,
            largura
        );

        pdf.text(codigo, margem, y);

        y += codigo.length * 7 + 10;

        pdf.setFontSize(9);

        pdf.text(
            "Guarde este comprovante para consultar os dados do seu agendamento.",
            105,
            y,
            { align: "center" }
        );


        // BAIXAR PDF
        pdf.save(`comprovante-agendamento-${idAgendamento}.pdf`);

    } catch (erro) {

        console.error("Erro ao gerar PDF:", erro);

        alert("Ocorreu um erro ao gerar o comprovante.");

    }
}


// ============================
// CRIAR COMPROVANTE NA TELA
// ============================

function mostrarComprovante(dados, idAgendamento) {

    const formulario = botao.closest("form");

    const conteudo = document.createElement("div");

    conteudo.id = "comprovanteAgendamento";

    conteudo.innerHTML = `
        <div class="comprovante-container">

            <div class="comprovante-topo">
                <div class="comprovante-icone">✓</div>

                <h2>Agendamento realizado!</h2>

                <p>Seu horário foi reservado com sucesso.</p>
            </div>

            <div class="comprovante-documento">

                <div class="comprovante-cabecalho">
                    <h2>COMPROVANTE DE AGENDAMENTO</h2>
                    <p>Documento de confirmação do paciente</p>
                </div>

                <div class="comprovante-status">
                    AGENDAMENTO REALIZADO
                </div>

                <div class="comprovante-secao">
                    <h3>Dados do paciente</h3>

                    <p><strong>Nome:</strong> ${escaparHTML(dados.nomePaciente)}</p>
                    <p><strong>Telefone:</strong> ${escaparHTML(dados.telefone)}</p>
                    <p><strong>Finalidade:</strong> ${escaparHTML(dados.finalidade)}</p>
                </div>

                <div class="comprovante-secao">
                    <h3>Dados do acompanhante</h3>

                    <p><strong>Nome:</strong> ${escaparHTML(dados.nomeParceiro)}</p>
                    <p><strong>Telefone:</strong> ${escaparHTML(dados.telefoneParceiro || "Não informado")}</p>
                </div>

                <div class="comprovante-secao">
                    <h3>Dados da consulta</h3>

                    <p><strong>Data:</strong> ${formatarData(dados.dataConsulta)}</p>
                    <p><strong>Horário:</strong> ${escaparHTML(dados.horarioConsulta)}</p>
                    <p><strong>Status:</strong> Agendada</p>
                    <p><strong>Pagamento:</strong> Pendente</p>
                </div>

                <div class="comprovante-identificacao">
                    <p><strong>Código do agendamento:</strong></p>
                    <span>${escaparHTML(idAgendamento)}</span>
                </div>

                <div class="comprovante-rodape">
                    <p>Guarde este comprovante para consultar os dados do seu agendamento.</p>
                    <p>Em caso de dúvidas, entre em contato com a clínica.</p>
                </div>

            </div>

            <div class="comprovante-acoes">

                <button type="button" id="btnBaixarComprovante">
                    Baixar comprovante em PDF
                </button>

                <button type="button" id="btnNovoAgendamento">
                    Voltar ao início
                </button>

            </div>

        </div>
    `;


    // ESCONDER FORMULÁRIO
    if (formulario) {
        formulario.style.display = "none";
    } else {
        const areaFormulario = document.querySelector(".form-agendamento");

        if (areaFormulario) {
            areaFormulario.style.display = "none";
        }
    }


    // ESCONDER BOAS-VINDAS
    const boasVindas = document.getElementById("boasVindas");

    if (boasVindas) {
        boasVindas.style.display = "none";
    }


    document.body.appendChild(conteudo);

    adicionarEstiloComprovante();


    // BOTÃO PDF
    document.getElementById("btnBaixarComprovante")
        .addEventListener("click", function () {

            baixarComprovantePDF(dados, idAgendamento);

        });


    // VOLTAR AO INÍCIO
    document.getElementById("btnNovoAgendamento")
        .addEventListener("click", function () {

            location.reload();

        });


    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });

}


// ============================
// ESTILO DO COMPROVANTE
// ============================

function adicionarEstiloComprovante() {

    if (document.getElementById("estiloComprovante")) return;

    const estilo = document.createElement("style");

    estilo.id = "estiloComprovante";

    estilo.textContent = `

        #comprovanteAgendamento {
            width: 100%;
            max-width: 650px;
            margin: 30px auto;
            padding: 20px;
            box-sizing: border-box;
            font-family: Arial, sans-serif;
            color: #222;
        }

        .comprovante-container {
            width: 100%;
        }

        .comprovante-topo {
            text-align: center;
            margin-bottom: 30px;
        }

        .comprovante-icone {
            width: 65px;
            height: 65px;
            border-radius: 50%;
            background: #e1f5e8;
            color: #168344;
            font-size: 38px;
            font-weight: bold;
            line-height: 65px;
            margin: 0 auto 15px;
        }

        .comprovante-topo h2 {
            margin: 0 0 8px;
            font-size: 25px;
        }

        .comprovante-topo p {
            color: #666;
        }

        .comprovante-documento {
            background: white;
            border: 1px solid #ddd;
            border-radius: 12px;
            padding: 30px;
            box-shadow: 0 4px 18px rgba(0,0,0,0.06);
        }

        .comprovante-cabecalho {
            text-align: center;
            border-bottom: 1px solid #ddd;
            padding-bottom: 20px;
        }

        .comprovante-cabecalho h2 {
            font-size: 20px;
            margin: 0 0 8px;
        }

        .comprovante-cabecalho p {
            color: #777;
            font-size: 13px;
        }

        .comprovante-status {
            text-align: center;
            background: #e5f5eb;
            color: #168344;
            padding: 12px;
            border-radius: 6px;
            font-weight: bold;
            margin: 20px 0;
        }

        .comprovante-secao {
            border-bottom: 1px solid #eee;
            padding: 15px 0;
        }

        .comprovante-secao h3 {
            font-size: 16px;
            margin: 0 0 15px;
        }

        .comprovante-secao p {
            font-size: 14px;
            margin: 9px 0;
            line-height: 1.5;
        }

        .comprovante-identificacao {
            margin-top: 20px;
            padding: 15px;
            background: #f5f5f5;
            border-radius: 6px;
            overflow-wrap: anywhere;
        }

        .comprovante-identificacao p {
            margin-top: 0;
        }

        .comprovante-identificacao span {
            font-size: 12px;
            color: #555;
        }

        .comprovante-rodape {
            text-align: center;
            margin-top: 25px;
            color: #777;
            font-size: 12px;
            line-height: 1.5;
        }

        .comprovante-acoes {
            display: flex;
            flex-direction: column;
            gap: 12px;
            margin-top: 25px;
        }

        .comprovante-acoes button {
            border: none;
            padding: 15px;
            border-radius: 7px;
            cursor: pointer;
            font-size: 15px;
            font-weight: bold;
        }

        #btnBaixarComprovante {
            background: #176b45;
            color: white;
        }

        #btnNovoAgendamento {
            background: #eeeeee;
            color: #333;
        }

    `;

    document.head.appendChild(estilo);
}


// ============================
// SALVAR AGENDAMENTO
// ============================

if (botao) {

    botao.addEventListener("click", async function () {

        if (diaBloqueado) {
            alert("Não é possível agendar aos domingos.");
            return;
        }

        const nome = document.getElementById("nome").value.trim();
        const telefone = telefoneInput.value.trim();

        let finalidade = document.getElementById("finalidade").value;

        const finalidadeOutro =
            document.getElementById("finalidadeOutro");

        const parceiro =
            document.getElementById("nome_parceiro").value.trim();

        const telefoneParceiro = telefoneParceiroInput
            ? telefoneParceiroInput.value.trim()
            : "";

        const data = dataInput.value;
        const horario = horarioSelect.value;


        // VALIDAR DATA
        if (isDataPassada(data)) {
            alert("Você não pode agendar em datas passadas!");
            return;
        }


        // VALIDAR OUTRA FINALIDADE
        if (finalidade === "Outro") {

            if (!finalidadeOutro || !finalidadeOutro.value.trim()) {
                alert("Digite qual é a finalidade.");
                return;
            }

            finalidade = finalidadeOutro.value.trim();
        }


        // VALIDAR CAMPOS
        if (
            !nome ||
            !telefone ||
            !finalidade ||
            !parceiro ||
            !data ||
            !horario
        ) {

            alert("Preencha todos os campos obrigatórios!");
            return;

        }


        try {

            botao.disabled = true;
            botao.innerText = "Salvando...";


            // VERIFICAR SE O HORÁRIO JÁ ESTÁ OCUPADO
            const horarioOcupado = await db
                .collection("horariosOcupados")
                .doc(`${data}_${horario}`)
                .get();


            if (horarioOcupado.exists) {

                alert("Horário já ocupado!");

                botao.disabled = false;
                botao.innerText = "Continuar";

                return;

            }


            const user = firebase.auth().currentUser;


            // DADOS DO AGENDAMENTO
            const agendamento = {

                nomePaciente: nome,

                nomeBuscaPartes: gerarPartesNome(nome),

                telefone: telefone,

                finalidade: finalidade,

                nomeParceiro: parceiro,

                telefoneParceiro: telefoneParceiro,

                dataConsulta: data,

                horarioConsulta: horario,

                pagamento: {
                    status: "pendente"
                },

                consulta: {
                    status: "agendada"
                },

                criadoEm: firebase.firestore.FieldValue.serverTimestamp()

            };


            if (user) {
                agendamento.userId = user.uid;
            }


            // SALVAR AGENDAMENTO
            const documentoAgendamento = await db
                .collection("agendamentos")
                .add(agendamento);


            // REGISTRAR HORÁRIO OCUPADO
            await db
                .collection("horariosOcupados")
                .doc(`${data}_${horario}`)
                .set({

                    data: data,

                    horario: horario,

                    criadoEm: firebase.firestore.FieldValue.serverTimestamp()

                });


            // MOSTRAR COMPROVANTE
            mostrarComprovante(
                agendamento,
                documentoAgendamento.id
            );


        } catch (error) {

            console.error("Erro ao salvar agendamento:", error);

            alert(
                "Erro ao salvar agendamento. " +
                "Entre em contato com a clínica antes de tentar novamente."
            );

            botao.disabled = false;
            botao.innerText = "Continuar";

        }

    });

}


// ============================
// BOAS-VINDAS
// ============================

window.addEventListener("load", () => {

    const tela = document.getElementById("boasVindas");

    if (!tela) return;

    setTimeout(() => {
        tela.classList.add("saindo");
    }, 1900);

});


console.log("cliente_agendamento.js carregado");
