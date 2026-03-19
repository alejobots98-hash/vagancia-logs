const { Client, GatewayIntentBits, EmbedBuilder } = require("discord.js");
const fs = require("fs");
const config = require("./config.json");

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ],
  partials: ["MESSAGE", "CHANNEL", "REACTION"]
});

// ===== JSON SAFE =====
function readLogs() {
  try {
    const data = JSON.parse(fs.readFileSync("./logs.json"));
    if (!data.deletedMessages) data.deletedMessages = [];
    if (!data.editedMessages) data.editedMessages = [];
    return data;
  } catch {
    return { deletedMessages: [], editedMessages: [] };
  }
}

function saveLogs(data) {
  fs.writeFileSync("./logs.json", JSON.stringify(data, null, 2));
}

// ===== CACHE =====
const messageCache = new Map();

// ===== READY =====
client.on("clientReady", () => {
  console.log(`✅ Bot listo como ${client.user.tag}`);
});

// ===== CAPTURAR MENSAJES =====
client.on("messageCreate", (message) => {
  if (!message.guild || message.author.bot) return;

  const attachments = [];
  for (const att of message.attachments.values()) {
    attachments.push(att.url);
  }

  messageCache.set(message.id, {
    content: message.content || "Sin texto",
    author: message.author.tag,
    authorId: message.author.id,
    avatar: message.author.displayAvatarURL({ dynamic: true }),
    attachments
  });
});

// ===== MENSAJE BORRADO =====
client.on("messageDelete", async (message) => {
  try {
    if (message.partial) await message.fetch();
  } catch {}

  if (!message.guild) return;

  const cached = messageCache.get(message.id);

  const user = cached?.author
    ? `<@${cached.authorId}>`
    : message.author
    ? `${message.author}`
    : "⚠️ Usuario desconocido";

  const content =
    cached?.content ||
    message.content ||
    "⚠️ No se pudo recuperar el contenido";

  const attachments =
    cached?.attachments?.length > 0
      ? cached.attachments
      : message.attachments?.map(a => a.url) || [];

  const avatar =
    cached?.avatar ||
    message.author?.displayAvatarURL({ dynamic: true });

  const logs = readLogs();

  logs.deletedMessages.push({
    user,
    content,
    attachments,
    date: new Date()
  });

  saveLogs(logs);

  const channel = message.guild.channels.cache.get(config.logChannelId);
  if (!channel) return;

  const embed = new EmbedBuilder()
    .setColor("#ff3b3b")
    .setAuthor({
      name: "Mensaje eliminado",
      iconURL: avatar
    })
    .setDescription(`👤 **Usuario:** ${user}\n\n💬 **Mensaje:**\n${content}`)
    .setFooter({
      text: `ID: ${message.id}`
    })
    .setTimestamp();

  if (attachments.length > 0) {
    embed.addFields({
      name: "📎 Archivos",
      value: attachments.join("\n")
    });

    // Si es imagen, mostrar preview
    embed.setImage(attachments[0]);
  }

  channel.send({ embeds: [embed] });
});

// ===== MENSAJE EDITADO =====
client.on("messageUpdate", async (oldMsg, newMsg) => {
  try {
    if (oldMsg.partial) await oldMsg.fetch();
    if (newMsg.partial) await newMsg.fetch();
  } catch {}

  if (!oldMsg.guild || oldMsg.author?.bot) return;
  if (oldMsg.content === newMsg.content) return;

  const avatar = oldMsg.author.displayAvatarURL({ dynamic: true });

  const logs = readLogs();

  logs.editedMessages.push({
    user: oldMsg.author.tag,
    before: oldMsg.content,
    after: newMsg.content,
    date: new Date()
  });

  saveLogs(logs);

  const channel = oldMsg.guild.channels.cache.get(config.logChannelId);

  const embed = new EmbedBuilder()
    .setColor("#ffaa00")
    .setAuthor({
      name: "Mensaje editado",
      iconURL: avatar
    })
    .addFields(
      {
        name: "👤 Usuario",
        value: `${oldMsg.author}`,
        inline: true
      },
      {
        name: "📝 Antes",
        value: oldMsg.content || "Vacío"
      },
      {
        name: "✏️ Después",
        value: newMsg.content || "Vacío"
      }
    )
    .setFooter({
      text: `ID: ${oldMsg.id}`
    })
    .setTimestamp();

  channel.send({ embeds: [embed] });
});

// ===== LOGIN =====
client.login(process.env.TOKEN);