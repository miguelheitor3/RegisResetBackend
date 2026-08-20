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

const https = require("https");
const express = require("express");


// ============================================================
// CONFIGURAÇÕES
// ============================================================

// Token do bot
// Configurado no Render como variável de ambiente.
const DISCORD_TOKEN = process.env.DISCORD_TOKEN;

// Seu ID do Discord
const AUTHORIZED_USER_ID = "475893324407111690";

// ID do servidor
const GUILD_ID = "1536879738029608970";

// ID do canal onde o painel será enviado
const CHANNEL_ID = "1539804013002756238";

// URL do backend Railway
const RESET_URL =
    "https://regis-production-2734.up.railway.app/regi/reset";


// ============================================================
// VERIFICAÇÃO DAS CONFIGURAÇÕES
// ============================================================

if (!DISCORD_TOKEN) {
    console.error("❌ ERRO: DISCORD_TOKEN não configurado.");
    process.exit(1);
}


// ============================================================
// SERVIDOR HTTP PARA O RENDER
// ============================================================

// O Render Web Service precisa detectar uma porta aberta.
// Este servidor não interfere no funcionamento do Discord Bot.

const app = express();

const PORT = process.env.PORT || 3000;


// Rota principal
app.get("/", (req, res) => {

    res.status(200).send(
        "Discord Bot do Regis está online."
    );

});


// Rota de saúde
app.get("/health", (req, res) => {

    res.status(200).json({

        online: true,

        bot: client.user
            ? client.user.tag
            : null

    });

});


// Iniciar servidor HTTP
app.listen(
    PORT,
    "0.0.0.0",
    () => {

        console.log(
            `🌐 Servidor HTTP rodando na porta ${PORT}`
        );

    }
);


// ============================================================
// CLIENT DO DISCORD
// ============================================================

const client = new Client({

    intents: [
        GatewayIntentBits.Guilds
    ]

});


// ============================================================
// FUNÇÃO PARA FAZER POST NO RAILWAY
// ============================================================

function resetRegis() {

    return new Promise((resolve, reject) => {

        const request = https.request(

            RESET_URL,

            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                }
            },

            (response) => {

                let data = "";

                response.on(
                    "data",
                    chunk => {

                        data += chunk;

                    }
                );

                response.on(
                    "end",
                    () => {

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


        request.on(
            "error",
            reject
        );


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
    command => command.toJSON()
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
// REGISTRAR /SETUP
// ============================================================

async function registerCommands() {

    try {

        console.log(
            "Registrando comando /setup..."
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
            `✅ Bot conectado como ${client.user.tag}`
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
            // COMANDO /SETUP
            // ==================================================

            if (
                interaction.isChatInputCommand()
            ) {

                if (
                    interaction.commandName !== "setup"
                ) {

                    return;

                }


                // ==============================================
                // VERIFICAÇÃO DE PERMISSÃO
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
                // BUSCAR O CANAL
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
                // CRIAR BOTÃO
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


                // ==============================================
                // VERIFICAÇÃO DE PERMISSÃO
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
                // MOSTRAR PROCESSANDO
                // ==============================================

                await interaction.deferReply({

                    ephemeral: true

                });


                try {

                    // ==========================================
                    // FAZER POST NO RAILWAY
                    // ==========================================

                    const result =
                        await resetRegis();


                    console.log(
                        "POST /regi/reset:",
                        result
                    );


                    // ==========================================
                    // SUCESSO
                    // ==========================================

                    await interaction.editReply({

                        content:
                            "✅ **Regis resetado com sucesso!**\n" +
                            "O ciclo foi reiniciado."

                    });


                    // ==========================================
                    // APAGAR RESPOSTA DEPOIS DE 3 SEGUNDOS
                    // ==========================================

                    setTimeout(
                        async () => {

                            try {

                                await interaction.deleteReply();

                            } catch (error) {

                                console.error(
                                    "Não foi possível apagar a mensagem:",
                                    error
                                );

                            }

                        },
                        3000
                    );


                    console.log(
                        `🔄 ${interaction.user.tag} resetou o Regis.`
                    );


                } catch (error) {

                    // ==========================================
                    // ERRO
                    // ==========================================

                    console.error(
                        "❌ Erro ao resetar Regis:",
                        error
                    );


                    await interaction.editReply({

                        content:
                            "❌ **Erro ao resetar o Regis.**\n" +
                            "O backend do Railway não respondeu corretamente."

                    });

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
// LOGIN DO DISCORD
// ============================================================

client.login(
    DISCORD_TOKEN
);
