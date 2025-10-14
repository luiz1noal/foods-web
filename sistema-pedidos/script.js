// Configuração do MQTT
const BROKER = "wss://broker.hivemq.com:8884/mqtt";
const TOPIC_PEDIDOS = "senai/pedidos";
const TOPIC_PRONTOS = "senai/pedidos/prontos";
const TOPIC_ENTREGUES = "senai/pedidos/entregues";

let client = mqtt.connect(BROKER, {
  clientId: "web_" + Math.random().toString(16).substr(2, 8)
});

client.on("connect", () => {
  console.log("✅ Conectado ao MQTT");
  client.subscribe([TOPIC_PEDIDOS, TOPIC_PRONTOS, TOPIC_ENTREGUES]);
  updateStatus(true);
});

client.on("offline", () => updateStatus(false));

client.on("message", (topic, message) => {
  const pedido = JSON.parse(message.toString());

  if (topic === TOPIC_PEDIDOS) mostrarNaCozinha(pedido);
  if (topic === TOPIC_PRONTOS) mostrarNoEntregador(pedido);
  if (topic === TOPIC_ENTREGUES) removerEntrega(pedido.id);
});

// Cardapio
const cardapio = [
  { id: 1, nome: "Hambúrguer", preco: 15.0 },
  { id: 2, nome: "Pizza", preco: 25.0 },
  { id: 3, nome: "Refrigerante", preco: 5.0 },
  { id: 4, nome: "Batata Frita", preco: 10.0 },
  { id: 5, nome: "Suco", preco: 7.5 }
];

let carrinho = [];

function renderCardapio() {
  const divCardapio = document.getElementById("cardapio");
  if (!divCardapio) return;
  divCardapio.innerHTML = cardapio
    .map(
      item => `
        <div class="item-card" onclick="adicionarAoCarrinho(${item.id})">
          <span>${item.nome}</span> - <strong>R$ ${item.preco.toFixed(2)}</strong>
        </div>
      `
    )
    .join('');
}

function adicionarAoCarrinho(id) {
  const item = cardapio.find(i => i.id === id);
  if (!item) return;

  carrinho.push({ ...item, quantidade: 1 });
  renderCarrinho();
}

function renderCarrinho() {
  const ul = document.getElementById("itensCarrinho");
  ul.innerHTML = carrinho
    .map(
      (item, index) => `
      <li>${item.nome} x${item.quantidade} - R$ ${item.preco.toFixed(2)}
        <button type="button" onclick="removerDoCarrinho(${index})">X</button>
      </li>
    `
    )
    .join("");

  const total = carrinho.reduce((sum, item) => sum + item.preco * item.quantidade, 0);
  document.getElementById("totalCarrinho").textContent = total.toFixed(2);
}

function removerDoCarrinho(index) {
  carrinho.splice(index, 1);
  renderCarrinho();
}

// Finalização do Pedido, com a validação dos campos
function finalizarPedido() {
  const mesa = document.getElementById("mesa").value.trim();
  const nome = document.getElementById("nome").value.trim();

  if (mesa === "" || Number(mesa) <= 0) {
    alert("⚠️ Informe um número de mesa válido.");
    return;
  }

  if (nome === "") {
    alert("⚠️ Informe o nome do cliente.");
    return;
  }

  if (carrinho.length === 0) {
    alert("⚠️ Adicione pelo menos um item ao carrinho.");
    return;
  }

  const pedido = {
    id: Date.now(),
    mesa,
    nome,
    itens: [...carrinho],
    total: carrinho.reduce((sum, i) => sum + i.preco * i.quantidade, 0),
    status: "enviado"
  };

  client.publish(TOPIC_PEDIDOS, JSON.stringify(pedido));
  console.log("📡 Pedido enviado:", pedido);

  // Limpa os campos e o carrinho
  carrinho = [];
  renderCarrinho();
  document.getElementById("mesa").value = "";
  document.getElementById("nome").value = "";
  alert("✅ Pedido enviado com sucesso!");
}

// Telas da Cozinha e do Entregador
function mostrarNaCozinha(pedido) {
  const lista = document.getElementById("listaPedidos");
  if (!lista) return;

  const div = document.createElement("div");
  div.className = "pedido";
  div.id = "pedido_" + pedido.id;
  div.dataset.pedido = JSON.stringify(pedido);

  const itens = Array.isArray(pedido.itens)
    ? pedido.itens
    : [{ nome: pedido.itens, quantidade: 1, preco: 0 }];

  div.innerHTML = `
    <strong>Mesa ${pedido.mesa}</strong> - ${pedido.nome}<br>
    ${itens.map(i => `${i.nome} x${i.quantidade} - R$ ${i.preco.toFixed(2)}`).join("<br>")}<br>
    <strong>Total: R$ ${pedido.total.toFixed(2)}</strong><br>
    <button onclick="marcarComoPronto(${pedido.id})">Marcar como Pronto</button>
  `;

  lista.appendChild(div);
}

function marcarComoPronto(id) {
  const div = document.getElementById("pedido_" + id);
  if (!div) return;

  const pedido = JSON.parse(div.dataset.pedido);
  client.publish(TOPIC_PRONTOS, JSON.stringify(pedido));
  div.remove();
}

function mostrarNoEntregador(pedido) {
  const lista = document.getElementById("listaEntregas");
  if (!lista) return;

  const div = document.createElement("div");
  div.className = "pedido";
  div.id = "entrega_" + pedido.id;

  div.innerHTML = `
    <strong>Mesa ${pedido.mesa}</strong> - ${pedido.nome}<br>
    ${pedido.itens.map(i => `${i.nome} x${i.quantidade} - R$ ${i.preco.toFixed(2)}`).join("<br>")}<br>
    <strong>Total: R$ ${pedido.total.toFixed(2)}</strong><br>
    <button onclick="marcarComoEntregue(${pedido.id})">Entregue</button>
  `;

  lista.appendChild(div);
}

function marcarComoEntregue(id) {
  client.publish(TOPIC_ENTREGUES, JSON.stringify({ id }));
  removerEntrega(id);
}

function removerEntrega(id) {
  const div = document.getElementById("entrega_" + id);
  if (div) div.remove();
}

// Status do MQTT
function updateStatus(connected) {
  const statusCliente = document.getElementById("statusCliente");
  const statusCozinha = document.getElementById("statusCozinha");
  const statusEntregador = document.getElementById("statusEntregador");

  [statusCliente, statusCozinha, statusEntregador].forEach(el => {
    if (!el) return;
    el.textContent = connected
      ? "🟢 Conectado ao MQTT"
      : "🔴 Desconectado do MQTT";
  });
}

// Inicialização
document.addEventListener("DOMContentLoaded", () => {
  renderCardapio();

  const form = document.getElementById("formPedido");
  if (form) {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      finalizarPedido();
    });
  }
});
