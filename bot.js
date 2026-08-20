```js
const {
    Client,
    GatewayIntentBits,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    Events,
    REST,
    Routes,
    SlashCommandBuilder
} = require("discord.js");

const express = require("express");
const https = require("https");


// ============================================================
// CONFIGURAÇÕES
// ============================================================

const DISCORD_TOKEN = process.env.DISCORD_TOKEN;

// ID do seu usuário Discord
const AUTHORIZED_USER_ID = "475893324407111690";

// ID do servidor Discord
const GUILD_ID = "1536879738029608970";

// ID do canal onde o painel será enviado
const CHANNEL_ID = "1539804013002756238";

// Backend que está hospedado no Railway
const RESET_URL =
    "https://regis-production-2734.up.railway.app/regi/reset";

// Porta fornecida pelo Render
const PORT = process.env.PORT || 3000;


// ============================================================
// VERIFICAÇÃO DAS CONFIGURAÇÕES
// ============================================================

if (!DISCORD_TOKEN) {

    console.error(
        "❌ ERRO: DISCORD_TOKEN não configurado."
    );

    process.exit(1);

}


// ============================================================
// CLIENT DO DISCORD
// ============================================================

const client = new Client({

    intents: [
        GatewayIntentBits.Guilds
    ]

});


// ============================================================
// SERVIDOR HTTP PARA O RENDER
// ============================================================

const app = express();

app.use(express.json());


// ------------------------------------------------------------
// Página principal
// ------------------------------------------------------------

app.get("/", (req, res) => {

    res.status(200).send(
        "✅ Post Reset está online."
    );

});


// ------------------------------------------------------------
// Health Check
// ------------------------------------------------------------

app.get("/health", (req, res) => {

    res.status(200).json({

        online: true,

        discord_connected:
            client.isReady(),

        bot:
            client.user
                ? client.user.tag
                : null,

        uptime:
            Math.floor(process.uptime()),

        timestamp:
            new Date().toISOString()

    });

});


// ============================================================
// INICIAR SERVIDOR HTTP
// ============================================================

app.listen(

    PORT,

    "0.0.0.0",

    () => {

        console.log(
            `🌐 Servidor HTTP iniciado na porta ${PORT}`
        );

    }

);


// ============================================================
// AGENTE HTTPS
// ============================================================

// Mantém conexões HTTPS reutilizáveis quando possível.

const httpsAgent = new https.Agent({

    keepAlive: true,

    maxSockets: 10

});


// ============================================================
// FUNÇÃO PARA RESETAR NO RAILWAY
// ============================================================

function resetRegis() {

    return new Promise((resolve, reject) => {

        console.log(
            "📡 Enviando POST para o backend..."
        );

        console.log(
            `➡️ ${RESET_URL}`
        );


        const request = https.request(

            RESET_URL,

            {

                method: "POST",

                agent: httpsAgent,

                headers: {

                    "Content-Type":
                        "application/json",

                    "Content-Length": 0

                },

                timeout: 8000

            },


            response => {

                let data = "";


                response.setEncoding(
                    "utf8"
                );


                response.on(
                    "data",
                    chunk => {

                        data += chunk;

                    }
                );


                response.on(
                    "end",
                    () => {

                        console.log(
                            `📥 Backend respondeu HTTP ${response.statusCode}`
                        );


                        if (

                            response.statusCode >= 200 &&

                            response.statusCode < 300

                        ) {

                            resolve(data);

                        } else {

                            reject(

                                new Error(

                                    `HTTP ${response.statusCode}: ${data}`

                                )

                            );

                        }

                    }
                );

            }

        );


        // ----------------------------------------------------
        // Timeout
        // ----------------------------------------------------

        request.on(
            "timeout",
            () => {

                console.error(
                    "⏱️ Timeout aguardando o backend."
                );


                request.destroy(

                    new Error(
                        "Timeout de 8 segundos."
                    )

                );

            }
        );


        // ----------------------------------------------------
        // Erro
        // ----------------------------------------------------

        request.on(
            "error",
            error => {

                console.error(
                    "❌ Erro no POST:",
                    error.message
                );


                reject(error);

            }
        );


        // ----------------------------------------------------
        // Enviar
        // ----------------------------------------------------

        request.end();

    });

}


// ============================================================
// COMANDO /SETUP
// ============================================================

const commands = [

    new SlashCommandBuilder()

        .setName("setup")

        .setDescription(
            "Cria o painel para resetar o Regis."
        )

].map(

    command =>
        command.toJSON()

);


// ============================================================
// REST DO DISCORD
// ============================================================

const rest = new REST({

    version: "10"

}).setToken(

    DISCORD_TOKEN

);


// ============================================================
// REGISTRAR COMANDO
// ============================================================

async function registerCommands() {

    try {

        console.log(
            "🔧 Registrando comando /setup..."
        );


        await rest.put(

            Routes.applicationGuildCommands(

                client.user.id,

                GUILD_ID

            ),

            {

                body: commands

            }

        );


        console.log(
            "✅ Comando /setup registrado!"
        );


    } catch (error) {

        console.error(
            "❌ Erro ao registrar /setup:",
            error
        );

    }

}


// ============================================================
// BOT ONLINE
// ============================================================

client.once(

    Events.ClientReady,

    async () => {

        console.log(
            "================================================"
        );

        console.log(
            `🤖 Bot conectado como ${client.user.tag}`
        );

        console.log(
            `🆔 Bot ID: ${client.user.id}`
        );

        console.log(
            "================================================"
        );


        await registerCommands();

    }

);


// ============================================================
// INTERAÇÕES
// ============================================================

client.on(

    Events.InteractionCreate,

    async interaction => {

        try {


            // ==================================================
            // /SETUP
            // ==================================================

            if (
                interaction.isChatInputCommand()
            ) {

                if (
                    interaction.commandName !== "setup"
                ) {

                    return;

                }


                console.log(
                    `⚙️ /setup usado por ${interaction.user.tag}`
                );


                // ==============================================
                // PERMISSÃO
                // ==============================================

                if (

                    interaction.user.id !==
                    AUTHORIZED_USER_ID

                ) {

                    return interaction.reply({

                        content:
                            "❌ Você não tem permissão para usar este comando.",

                        ephemeral: true

                    });

                }


                // ==============================================
                // BUSCAR CANAL
                // ==============================================

                const channel =

                    await client.channels.fetch(

                        CHANNEL_ID

                    );


                if (!channel) {

                    return interaction.reply({

                        content:
                            "❌ Não consegui encontrar o canal configurado.",

                        ephemeral: true

                    });

                }


                // ==============================================
                // VERIFICAR CANAL
                // ==============================================

                if (
                    !channel.isTextBased()
                ) {

                    return interaction.reply({

                        content:
                            "❌ O canal configurado não aceita mensagens.",

                        ephemeral: true

                    });

                }


                // ==============================================
                // BOTÃO
                // ==============================================

                const button =

                    new ButtonBuilder()

                        .setCustomId(
                            "reset_regis"
                        )

                        .setLabel(
                            "Resetar Regis"
                        )

                        .setEmoji(
                            "🔄"
                        )

                        .setStyle(
                            ButtonStyle.Danger
                        );


                const row =

                    new ActionRowBuilder()

                        .addComponents(
                            button
                        );


                // ==============================================
                // ENVIAR PAINEL
                // ==============================================

                await channel.send({

                    content:

                        "🎯 **Controle do Regis**\n\n" +

                        "Use o botão abaixo para resetar manualmente o ciclo do Regis.",

                    components: [
                        row
                    ]

                });


                // ==============================================
                // RESPOSTA PRIVADA
                // ==============================================

                return interaction.reply({

                    content:
                        "✅ Painel do Regis criado no canal configurado.",

                    ephemeral: true

                });

            }


            // ==================================================
            // BOTÃO RESETAR REGIS
            // ==================================================

            if (
                interaction.isButton()
            ) {

                if (
                    interaction.customId !==
                    "reset_regis"
                ) {

                    return;

                }


                console.log(
                    `🔘 Botão Resetar Regis clicado por ${interaction.user.tag}`
                );


                // ==============================================
                // PERMISSÃO
                // ==============================================

                if (

                    interaction.user.id !==
                    AUTHORIZED_USER_ID

                ) {

                    return interaction.reply({

                        content:
                            "❌ Você não tem permissão para resetar o Regis.",

                        ephemeral: true

                    });

                }


                // ==============================================
                // RESPONDER IMEDIATAMENTE
                // ==============================================

                await interaction.reply({

                    content:
                        "🔄 **Resetando o Regis...**",

                    ephemeral: true

                });


                console.log(
                    "✅ Discord recebeu a resposta inicial."
                );


                // ==============================================
                // CHAMAR BACKEND
                // ==============================================

                try {

                    const result =
                        await resetRegis();


                    console.log(
                        "📦 Resposta do backend:",
                        result
                    );


                    // ==========================================
                    // SUCESSO
                    // ==========================================

                    await interaction.editReply({

                        content:

                            "✅ **Regis resetado com sucesso!**\n\n" +

                            "⏱️ O ciclo foi reiniciado."

                    });


                    console.log(
                        `🔄 ${interaction.user.tag} resetou o Regis.`
                    );


                    // ==========================================
                    // APAGAR APÓS 3 SEGUNDOS
                    // ==========================================

                    setTimeout(

                        async () => {

                            try {

                                await interaction.deleteReply();

                            } catch (error) {

                                console.error(

                                    "⚠️ Não foi possível apagar a resposta:",

                                    error.message

                                );

                            }

                        },

                        3000

                    );


                } catch (error) {

                    // ==========================================
                    // ERRO NO BACKEND
                    // ==========================================

                    console.error(
                        "❌ Falha ao resetar no backend:",
                        error.message
                    );


                    try {

                        await interaction.editReply({

                            content:

                                "❌ **Não foi possível resetar o Regis.**\n\n" +

                                "O backend demorou demais ou não respondeu."

                        });

                    } catch (editError) {

                        console.error(
                            "❌ Não foi possível atualizar a resposta:",
                            editError.message
                        );

                    }

                }

            }

        } catch (error) {

            console.error(
                "❌ Erro na interação:",
                error
            );

        }

    }

);


// ============================================================
// ERROS DO CLIENT DISCORD
// ============================================================

client.on(

    Events.Error,

    error => {

        console.error(
            "❌ Discord Client Error:",
            error
        );

    }

);


// ============================================================
// LOGIN
// ============================================================

console.log(
    "🔌 Conectando ao Discord..."
);


client.login(

    DISCORD_TOKEN

);
```
