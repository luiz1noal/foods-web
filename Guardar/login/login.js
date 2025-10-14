function login() {
  const usuario = document.getElementById("usuario").value.trim();
  const tipoUsuario = document.getElementById("tipo").value;

  if (!usuario) {
    alert("Digite seu nome!");
    return;
  }

  // Salva o usuário e o tipo no sessionStorage
  sessionStorage.setItem("usuario", usuario);
  sessionStorage.setItem("tipoUsuario", tipoUsuario);

  // Redireciona para a página de pedidos
  window.location.href = "../pedidos/pedidos.html";
}
function cadastrar() {
  const usuario = document.getElementById("usuario").value.trim();
  const tipoUsuario = document.getElementById("tipo").value;

  if (!usuario) {
    alert("Digite um nome!");
    return;
  }

  // Salva o usuário no localStorage
  localStorage.setItem("usuario_" + usuario, tipoUsuario);

  alert(`Usuário "${usuario}" cadastrado como ${tipoUsuario}!`);
}
