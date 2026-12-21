async function login() {

    const email = document.getElementById("email").value;
    const senha = document.getElementById("senha").value;
    const erro = document.getElementById("erro");


    erro.innerText = "";


    try {


        await firebase
        .auth()
        .signInWithEmailAndPassword(email, senha);



        window.location.replace("index.html");



    } catch(error) {


        console.log(error);

        erro.innerText = "Email ou senha inválidos.";

    }

}

function toggleSenha() {

    const senha = document.getElementById("senha");

    senha.type = senha.type === "password" ? "text" : "password";
}
