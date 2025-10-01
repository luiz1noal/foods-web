// Conexão com broker HiveMQ
const client = mqtt.connect("wss://broker.hivemq.com:8884/mqtt");

// Define o tipo de usuario: "cozinha", "caixa" ou "gerencia"
const usuario = sessionStorage.getItem("usuario");
const tipoUsuario = sessionStorage.getItem("tipoUsuario") || "cozinha";
console.log("Usuário:", usuario, "Tipo:", tipoUsuario);

let pedidos = [];

// Função para salvar no localStorage
function salvarPedidos() {
  localStorage.setItem("pedidos", JSON.stringify(pedidos));
}

// Carrega os pedidos do localStorage ao iniciar a página
window.onload = function() {
  const pedidosSalvos = localStorage.getItem("pedidos");
  if (pedidosSalvos) {
    pedidos = JSON.parse(pedidosSalvos);
    pedidos.forEach(p => mostrarPedido(p));
  }
}

// O que fazer quando se conectar ao broker
client.on("connect", () => {
  console.log("✅ Conectado ao HiveMQ Broker");
  client.subscribe("foods/pedidos", (err) => {
    if (err) console.error("Erro ao se inscrever no tópico:", err);
  });
});

// Quando receber uma mensagem
client.on("message", (topic, message) => {
  try {
    const pedido = JSON.parse(message.toString());

    if (!pedido.id) pedido.id = Date.now();
    if (!pedido.status) pedido.status = "recebido";

    // Só adiciona se não existir no array
    const existe = pedidos.some(p => p.id === pedido.id);
    if (!existe) {
      pedidos.push(pedido);
      salvarPedidos();
      mostrarPedido(pedido);
    }

  } catch (e) {
    console.error("Erro ao interpretar pedido:", e);
  }
});


// Função para filtrar e mostrar o pedido
function mostrarPedido(pedido) {
  // Definir status padrão se não existir
  if (!pedido.status) pedido.status = "recebido";

  // Filtragem por tipo de usuário
  if (
    (tipoUsuario === "cozinha" && pedido.status !== "pronto") ||
    (tipoUsuario === "caixa" && pedido.status === "pronto") ||
    tipoUsuario === "gerencia"
  ) {
    criarPedidoDiv(pedido);
  }
}

// Função para criar a div do pedido
function criarPedidoDiv(pedido) {
  const pedidosDiv = document.getElementById("pedidos");

  const div = document.createElement("div");
  div.classList.add("pedido"); 
  div.classList.add(pedido.status); // adiciona uma classe baseada no status

  div.innerHTML = `
    <strong>ID:</strong> ${pedido.id} <br>
    <strong>Mesa:</strong> ${pedido.mesa} <br>
    <strong>Cliente:</strong> ${pedido.cliente} <br>
    <strong>Itens:</strong> ${pedido.itens.join(", ")} <br>
    <strong>Total:</strong> R$ ${pedido.total.toFixed(2)}
    <br><button onclick="marcarPronto(this, ${pedido.id})">Marcar como Pronto</button>
  `;

  pedidosDiv.prepend(div);
}


// Função para marcar pedido como pronto
function marcarPronto(botao, pedidoId) {
  const pedidoDiv = botao.parentElement;

  // Atualiza a classe do pedido para mudar a cor
  pedidoDiv.classList.remove("recebido", "preparo");
  pedidoDiv.classList.add("pronto");

  botao.disabled = true;
  botao.innerText = "Pronto!";

  // Atualiza no array
  const pedido = pedidos.find(p => p.id === pedidoId);
  if (pedido) {
    pedido.status = "pronto";
    salvarPedidos();
  }

  publicarStatus(pedidoId, "pronto");
}


// Função para publicar os status via MQTT
function publicarStatus(pedidoId, status) {
  const msg = { id: pedidoId, status: status };
  client.publish("foods/pedidos/status", JSON.stringify(msg));
  console.log("Status publicado:", msg);
}

// Função para limpar todos os pedidos da tela
function limparPedidos() {
  const pedidosDiv = document.getElementById("pedidos");
  pedidosDiv.innerHTML = "";
  pedidos = [];                 // limpa array
  localStorage.removeItem("pedidos"); // limpa do localStorage
  console.log("Todos os pedidos foram limpos!");

  // Publica mensagem de limpar
  client.publish("foods/pedidos/limpar", "true");
}

function filtrarPedidosPorMesa(numeroMesa) {
  return pedidos.filter(p => p.mesa === numeroMesa);
}
