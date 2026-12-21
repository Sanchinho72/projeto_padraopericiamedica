
const lista = document.getElementById("listaAgendamentos");

let listaAgendamentos = [];
let pesquisaAtual = "";
let filtroAtual = "recentes";
let dataAtual = "";

let pesquisaId = 0;
let ultimoDocumento = null;
let temMaisAgendamentos = true;
let carregando = false;

const LIMITE_POR_PAGINA = 10;


// ============================
// BOTÃO CARREGAR MAIS
// ============================

const botaoCarregarMais = document.createElement("button");

botaoCarregarMais.id = "btnCarregarMais";
botaoCarregarMais.type = "button";
botaoCarregarMais.textContent = "Carregar mais consultas";
botaoCarregarMais.style.display = "none";
botaoCarregarMais.style.margin = "20px auto";
botaoCarregarMais.style.padding = "12px 24px";
botaoCarregarMais.style.cursor = "pointer";

lista.insertAdjacentElement("afterend", botaoCarregarMais);

botaoCarregarMais.addEventListener("click", carregarMaisAgendamentos);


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
// DATA ATUAL
// ============================

function obterDataHoje() {

    const hoje = new Date();

    hoje.setMinutes(
        hoje.getMinutes() - hoje.getTimezoneOffset()
    );

    return hoje.toISOString().split("T")[0];
}


// ============================
// MONTAR CONSULTA FIREBASE
// ============================

function montarConsultaFirestore() {

    let consultaFirebase = db.collection("agendamentos");

    // FILTRO POR DATA ESCOLHIDA

    if (dataAtual) {

        consultaFirebase = consultaFirebase.where(
            "dataConsulta",
            "==",
            dataAtual
        );

    } else if (filtroAtual === "hoje") {

        consultaFirebase = consultaFirebase.where(
            "dataConsulta",
            "==",
            obterDataHoje()
        );

    } else if (filtroAtual === "mes") {

        const hoje = new Date();

        const ano = hoje.getFullYear();
        const mes = hoje.getMonth();

        const inicioMes = new Date(ano, mes, 1);
        const inicioProximoMes = new Date(ano, mes + 1, 1);

        const formatarData = data => {

            const ano = data.getFullYear();
            const mes = String(data.getMonth() + 1).padStart(2, "0");
            const dia = String(data.getDate()).padStart(2, "0");

            return `${ano}-${mes}-${dia}`;
        };

        consultaFirebase = consultaFirebase
            .where("dataConsulta", ">=", formatarData(inicioMes))
            .where("dataConsulta", "<", formatarData(inicioProximoMes));
    }

    // FILTRO DE PAGAMENTO

    if (filtroAtual === "pendente") {

        consultaFirebase = consultaFirebase.where(
            "pagamento.status",
            "==",
            "pendente"
        );
    }

    if (filtroAtual === "pago") {

        consultaFirebase = consultaFirebase.where(
            "pagamento.status",
            "==",
            "pago"
        );
    }

    // FILTRO DE CONSULTA

    if (filtroAtual === "finalizada") {

        consultaFirebase = consultaFirebase.where(
            "consulta.status",
            "==",
            "finalizada"
        );
    }

    if (filtroAtual === "falta") {

        consultaFirebase = consultaFirebase.where(
            "consulta.resultado",
            "==",
            "nao_compareceu"
        );
    }

    return consultaFirebase
        .orderBy("dataConsulta", "desc")
        .orderBy("horarioConsulta", "desc");
}


// ============================
// CARREGAR PRIMEIRA PÁGINA
// ============================

async function carregarAgendamentos() {

    if (carregando) return;

    // Invalida pesquisas anteriores.
    pesquisaId++;

    carregando = true;

    listaAgendamentos = [];
    ultimoDocumento = null;
    temMaisAgendamentos = true;

    lista.innerHTML = "<p>Carregando consultas...</p>";

    botaoCarregarMais.style.display = "none";

    try {

        const consultaFirebase = montarConsultaFirestore();

        const resultado = await consultaFirebase
            .limit(LIMITE_POR_PAGINA)
            .get();

        resultado.forEach(doc => {

            listaAgendamentos.push({
                id: doc.id,
                ...doc.data()
            });

        });

        if (!resultado.empty) {

            ultimoDocumento =
                resultado.docs[resultado.docs.length - 1];
        }

        temMaisAgendamentos =
            resultado.size === LIMITE_POR_PAGINA;

        aplicarFiltros();

    } catch (error) {

        console.error("Erro ao carregar agendamentos:", error);

        lista.innerHTML = `
            <p>Erro ao carregar agendamentos. Verifique o console.</p>
        `;

    } finally {

        carregando = false;

        atualizarBotaoCarregarMais();
    }
}


// ============================
// CARREGAR MAIS 10 CONSULTAS
// ============================

async function carregarMaisAgendamentos() {

    if (carregando || !temMaisAgendamentos || !ultimoDocumento) {
        return;
    }

    carregando = true;

    botaoCarregarMais.textContent = "Carregando...";
    botaoCarregarMais.disabled = true;

    try {

        const consultaFirebase = montarConsultaFirestore();

        const resultado = await consultaFirebase
            .startAfter(ultimoDocumento)
            .limit(LIMITE_POR_PAGINA)
            .get();

        resultado.forEach(doc => {

            listaAgendamentos.push({
                id: doc.id,
                ...doc.data()
            });

        });

        if (!resultado.empty) {

            ultimoDocumento =
                resultado.docs[resultado.docs.length - 1];
        }

        temMaisAgendamentos =
            resultado.size === LIMITE_POR_PAGINA;

        aplicarFiltros();

    } catch (error) {

        console.error("Erro ao carregar mais consultas:", error);

        alert("Não foi possível carregar mais consultas.");

    } finally {

        carregando = false;

        atualizarBotaoCarregarMais();
    }
}


// ============================
// ATUALIZAR BOTÃO CARREGAR MAIS
// ============================

function atualizarBotaoCarregarMais() {

    // Durante a pesquisa global, não usamos paginação local.
    if (pesquisaAtual) {

        botaoCarregarMais.style.display = "none";
        return;
    }

    if (temMaisAgendamentos && listaAgendamentos.length > 0) {

        botaoCarregarMais.style.display = "block";
        botaoCarregarMais.disabled = false;
        botaoCarregarMais.textContent = "Carregar mais consultas";

    } else {

        botaoCarregarMais.style.display = "none";
    }
}


// ============================
// MOSTRAR CARDS
// ============================

function mostrarAgendamentos(agendamentos) {

    lista.innerHTML = "";

    if (agendamentos.length === 0) {

        lista.innerHTML = `
            <p>Nenhum agendamento encontrado.</p>
        `;

        return;
    }

    agendamentos.forEach((agendamento, index) => {

        const pagamento =
            agendamento.pagamento?.status || "pendente";

        const consulta =
            agendamento.consulta?.status || "agendada";

        const resultado =
            agendamento.consulta?.resultado || "";

        const finalidade =
            agendamento.finalidade || "Não informado";

        const textoConsulta = consulta
            .replaceAll("_", " ")
            .replaceAll("nao", "não");

        const classePagamento =
            pagamento === "pago" ? "pago" : "pendente";

        const classeConsulta =
            resultado === "nao_compareceu"
                ? "nao_compareceu"
                : consulta === "finalizada"
                    ? "finalizada"
                    : consulta === "cancelada"
                        ? "cancelada"
                        : "agendada";

        const dataFormatada =
            agendamento.dataConsulta
                ? agendamento.dataConsulta.split("-").reverse().join("/")
                : "Não informada";

        lista.innerHTML += `

            <div class="card-agendamento">

                <h3>AGENDAMENTO ${index + 1}</h3>

                <p>
                    <b>Paciente:</b>
                    ${agendamento.nomePaciente || ""}
                </p>

                <p>
                    <b>Telefone:</b>
                    ${agendamento.telefone || ""}
                </p>

                <p>
                    <b>Finalidade:</b>
                    ${finalidade}
                </p>

                <p>
                    <b>Parceiro:</b>
                    ${agendamento.nomeParceiro || ""}
                </p>

                <p>
                    <b>Telefone do parceiro:</b>
                    ${agendamento.telefoneParceiro || "Não informado"}
                </p>

                <p>
                    <b>Data:</b>
                    ${dataFormatada}
                </p>

                <p>
                    <b>Horário:</b>
                    ${agendamento.horarioConsulta || ""}
                </p>

                ${
                    resultado === "nao_compareceu"
                        ? `
                            <p class="consulta nao_compareceu">
                                Cliente não compareceu
                            </p>
                        `
                        : `
                            <p class="pagamento ${classePagamento}">
                                Pagamento: ${pagamento}
                            </p>
                        `
                }

                <p class="consulta ${classeConsulta}">
                    Status: ${textoConsulta}
                </p>

                <button
                    onclick="alterarPagamento('${agendamento.id}', '${pagamento}')"
                >
                    ${
                        pagamento === "pago"
                            ? "Cancelar pagamento"
                            : "Marcar como pago"
                    }
                </button>

                <button
                    onclick="alterarConsulta('${agendamento.id}', '${consulta}')"
                >
                    ${
                        consulta === "agendada"
                            ? "Finalizar consulta"
                            : consulta === "finalizada"
                                ? "Cancelar consulta"
                                : "Reativar consulta"
                    }
                </button>

                <button
                    onclick="marcarFalta('${agendamento.id}')"
                >
                    Paciente não compareceu
                </button>

                <button
                    class="btn-excluir"
                    onclick="excluirAgendamento('${agendamento.id}')"
                >
                    Excluir consulta
                </button>

            </div>
        `;
    });
}


// ============================
// PESQUISAR PACIENTE NO FIREBASE
// ============================

async function pesquisarPaciente(nome) {

    pesquisaAtual = normalizarNome(nome);

    const idAtual = ++pesquisaId;

    // Pesquisa apagada: volta para a listagem normal.
    if (!pesquisaAtual) {

        carregarAgendamentos();
        return;
    }

    const termos = pesquisaAtual
        .split(/\s+/)
        .filter(Boolean);

    const termosValidos = termos.filter(
        termo => termo.length >= 2
    );

    if (termosValidos.length === 0) {

        lista.innerHTML = `
            <p>Digite pelo menos 2 letras para pesquisar.</p>
        `;

        botaoCarregarMais.style.display = "none";
        return;
    }

    // Usa o maior termo para reduzir os resultados encontrados.
    const termoPesquisa = termosValidos.reduce(
        (maior, atual) =>
            atual.length > maior.length ? atual : maior
    );

    lista.innerHTML = "<p>Pesquisando pacientes...</p>";

    botaoCarregarMais.style.display = "none";

    try {

        const resultado = await db
            .collection("agendamentos")
            .where("nomeBuscaPartes", "array-contains", termoPesquisa)
            .get();

        // Impede que uma pesquisa antiga substitua a mais recente.
        if (idAtual !== pesquisaId) return;

        const encontrados = [];

        resultado.forEach(doc => {

            const dados = doc.data();

            const nomeNormalizado = normalizarNome(
                dados.nomePaciente
            );

            // Todos os termos precisam aparecer no nome.
            const todosTermosEncontrados = termos.every(termo =>
                nomeNormalizado.includes(termo)
            );

            if (todosTermosEncontrados) {

                encontrados.push({
                    id: doc.id,
                    ...dados
                });
            }
        });

        // Ordena os resultados por data e horário.
        encontrados.sort((a, b) => {

            const dataA =
                `${a.dataConsulta || ""} ${a.horarioConsulta || ""}`;

            const dataB =
                `${b.dataConsulta || ""} ${b.horarioConsulta || ""}`;

            return dataB.localeCompare(dataA);
        });

        listaAgendamentos = encontrados;

        mostrarAgendamentos(encontrados);

        botaoCarregarMais.style.display = "none";

        if (encontrados.length > 0) {

            const aviso = document.createElement("p");

            aviso.textContent =
                `${encontrados.length} consulta(s) encontrada(s).`;

            lista.prepend(aviso);
        }

    } catch (error) {

        console.error("Erro na pesquisa:", error);

        if (idAtual === pesquisaId) {

            lista.innerHTML = `
                <p>Erro ao pesquisar pacientes. Verifique o console.</p>
            `;
        }
    }
}


// ============================
// APLICAR FILTROS NORMAIS
// ============================

function aplicarFiltros() {

    let filtrados = [...listaAgendamentos];

    mostrarAgendamentos(filtrados);
}


// ============================
// FILTROS DOS BOTÕES
// ============================

function filtrarAgendamentos(filtro) {

    pesquisaAtual = "";

    const campoPesquisa =
        document.getElementById("pesquisaPaciente");

    if (campoPesquisa) {
        campoPesquisa.value = "";
    }

    filtroAtual = filtro;

    dataAtual = "";

    const filtroData =
        document.getElementById("filtroData");

    if (filtroData) {
        filtroData.value = "";
    }

    carregarAgendamentos();
}


// ============================
// FILTRO POR DATA
// ============================

function filtrarPorData(dataSelecionada) {

    pesquisaAtual = "";

    const campoPesquisa =
        document.getElementById("pesquisaPaciente");

    if (campoPesquisa) {
        campoPesquisa.value = "";
    }

    dataAtual = dataSelecionada;

    carregarAgendamentos();
}


// ============================
// ALTERAR PAGAMENTO
// ============================

async function alterarPagamento(id, status) {

    const novoStatus =
        status === "pago" ? "pendente" : "pago";

    try {

        await db
            .collection("agendamentos")
            .doc(id)
            .update({
                "pagamento.status": novoStatus
            });

        await carregarAgendamentos();

    } catch (error) {

        console.error(error);

        alert("Erro ao alterar pagamento.");
    }
}


// ============================
// ALTERAR CONSULTA
// ============================

async function alterarConsulta(id, status) {

    let novoStatus;

    if (status === "agendada") {

        novoStatus = "finalizada";

    } else if (status === "finalizada") {

        novoStatus = "cancelada";

    } else {

        novoStatus = "agendada";
    }

    try {

        await db
            .collection("agendamentos")
            .doc(id)
            .update({

                "consulta.status": novoStatus,
                "consulta.resultado": ""

            });

        await carregarAgendamentos();

    } catch (error) {

        console.error(error);

        alert("Erro ao alterar consulta.");
    }
}


// ============================
// MARCAR FALTA
// ============================

async function marcarFalta(id) {

    try {

        await db
            .collection("agendamentos")
            .doc(id)
            .update({

                "consulta.status": "finalizada",
                "consulta.resultado": "nao_compareceu"

            });

        await carregarAgendamentos();

    } catch (error) {

        console.error(error);

        alert("Erro ao marcar falta.");
    }
}


// ============================
// EXCLUIR AGENDAMENTO
// ============================

async function excluirAgendamento(id) {

    const confirmar = confirm(
        "Deseja realmente excluir essa consulta?"
    );

    if (!confirmar) return;

    try {

        const documento = await db
            .collection("agendamentos")
            .doc(id)
            .get();

        if (documento.exists) {

            const dados = documento.data();

            if (dados.dataConsulta && dados.horarioConsulta) {

                await db
                    .collection("horariosOcupados")
                    .doc(`${dados.dataConsulta}_${dados.horarioConsulta}`)
                    .delete();
            }
        }

        await db
            .collection("agendamentos")
            .doc(id)
            .delete();

        alert("Consulta excluída!");

        await carregarAgendamentos();

    } catch (error) {

        console.error(error);

        alert("Erro ao excluir consulta.");
    }
}


// ============================
// INICIAR PAINEL
// ============================

carregarAgendamentos();

