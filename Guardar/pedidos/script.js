// MQTT
const client = mqtt.connect("wss://broker.hivemq.com:8884/mqtt");

const usuario = sessionStorage.getItem("usuario");
const tipoUsuario = sessionStorage.getItem("tipoUsuario") || "cozinha";
console.log("Usuário:", usuario, "Tipo:", tipoUsuario);

let pedidos = [];

// LocalStorage
function salvarPedidos() {
  localStorage.setItem("pedidos", JSON.stringify(pedidos));
}

window.onload = function () {
  const pedidosSalvos = localStorage.getItem("pedidos");
  if (pedidosSalvos) {
    pedidos = JSON.parse(pedidosSalvos);
    pedidos.forEach(p => mostrarPedido(p));
  }
};

// Conexção MQTT
client.on("connect", () => {
  console.log("✅ Conectado ao HiveMQ Broker");
  client.subscribe("foods/pedidos");
  client.subscribe("foods/pedidos/status");
  client.subscribe("foods/pedidos/limpar");
});

// Recebe pedidos ou atualizaçoes
client.on("message", (topic, message) => {
  try {
    const data = JSON.parse(message.toString());

    if (topic === "foods/pedidos") {
      if (!data.id) data.id = Date.now();
      if (!data.status) data.status = "recebido";

      const existe = pedidos.some(p => p.id === data.id);
      if (!existe) {
        pedidos.push(data);
        salvarPedidos();
        mostrarPedido(data);
      }

    } else if (topic === "foods/pedidos/status") {
      const pedidoIndex = pedidos.findIndex(p => p.id === data.id);
      if (pedidoIndex !== -1) {
        pedidos[pedidoIndex].status = data.status;
    
        if (data.status === "entregue") {
          // Remove o pedido do array
          pedidos.splice(pedidoIndex, 1);
          salvarPedidos();
    
          // Remove o pedido da tela
          removerPedidoDaTela(data.id);
    
          console.log(`🧹 Pedido ${data.id} removido automaticamente após entrega`);
        } else {
          salvarPedidos();
          atualizarPedidoNaTela(pedidos[pedidoIndex]);
        }
      }
    }
    

  } catch (e) {
    console.error("Erro ao interpretar mensagem MQTT:", e);
  }
});

function removerPedidoDaTela(pedidoId) {
  const div = document.getElementById(`pedido-${pedidoId}`);
  if (div) {
    div.remove();
  }
}



// Exibição

function mostrarPedido(pedido) {
  if (!pedido.status) pedido.status = "recebido";

  // Filtragem por tipo de usuário
  if (
    (tipoUsuario === "cozinha" && pedido.status !== "pronto" && pedido.status !== "entregue") ||
    (tipoUsuario === "entregador" && pedido.status === "pronto") ||
    (tipoUsuario === "cliente" && pedido.cliente === usuario) ||  // o cliente ve apenas o dele
    tipoUsuario === "gerencia" ||
    tipoUsuario === "caixa"
  ) {
    criarPedidoDiv(pedido);
  }
}

function criarPedidoDiv(pedido) {
  const pedidosDiv = document.getElementById("pedidos");

  // Se ja existir div do pedido remove antes de recriar
  const antiga = document.getElementById(`pedido-${pedido.id}`);
  if (antiga) antiga.remove();

  const div = document.createElement("div");
  div.classList.add("pedido");
  div.classList.add(pedido.status);
  div.id = `pedido-${pedido.id}`;

  let botoesHTML = "";

  // Botões de acordo com o tipo do usuario
  if (tipoUsuario === "cozinha" && pedido.status === "recebido") {
    botoesHTML = `<button onclick="marcarPronto(${pedido.id})">Marcar como Pronto</button>`;
  } else if (tipoUsuario === "entregador" && pedido.status === "pronto") {
    botoesHTML = `<button onclick="marcarEntregue(${pedido.id})">Marcar como Entregue</button>`;
  } else if (tipoUsuario === "cliente") {
    botoesHTML = `<span>Status atual: <strong>${pedido.status}</strong></span>`;
  }

  div.innerHTML = `
    <strong>ID:</strong> ${pedido.id} <br>
    <strong>Mesa:</strong> ${pedido.mesa} <br>
    <strong>Cliente:</strong> ${pedido.cliente} <br>
    <strong>Itens:</strong> ${pedido.itens.join(", ")} <br>
    <strong>Total:</strong> R$ ${pedido.total.toFixed(2)}
    <br>${botoesHTML}
  `;

  pedidosDiv.prepend(div);
}

function atualizarPedidoNaTela(pedido) {
  criarPedidoDiv(pedido);
}

// Ações

function marcarPronto(pedidoId) {
  const pedido = pedidos.find(p => p.id === pedidoId);
  if (pedido) {
    pedido.status = "pronto";
    salvarPedidos();
    publicarStatus(pedidoId, "pronto");
    atualizarPedidoNaTela(pedido);
  }
}

function marcarEntregue(pedidoId) {
  const pedido = pedidos.find(p => p.id === pedidoId);
  if (pedido) {
    pedido.status = "entregue";
    salvarPedidos();
    publicarStatus(pedidoId, "entregue");
    atualizarPedidoNaTela(pedido);
  }
}

function publicarStatus(pedidoId, status) {
  const msg = { id: pedidoId, status };
  client.publish("foods/pedidos/status", JSON.stringify(msg));
  console.log("📡 Status publicado:", msg);
}

function limparPedidos() {
  client.publish("foods/pedidos/limpar", "true");
  limparPedidosLocal();
}

function limparPedidosLocal() {
  const pedidosDiv = document.getElementById("pedidos");
  pedidosDiv.innerHTML = "";
  pedidos = [];
  localStorage.removeItem("pedidos");
  console.log("🧹 Todos os pedidos foram limpos!");
}
