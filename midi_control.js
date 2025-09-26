// Variável para armazenar as configurações SysEx carregadas do JSON
let sysExConfigs = null;

// Variável global para o dispositivo MIDI de saída
let midiOutput = null;

// A função de cálculo do Checksum do CubeBaby
// IMPORTANTE: Aqui usamos o mapa (lookup) em vez de uma fórmula,
// pois a regra do CubeBaby não é óbvia.
function getChecksumFromMap(valorVolume) {
    // ESTA É A VERSÃO DE TESTE. SUBSTITUA POR SEU MAPA COMPLETO!
    const mapa_checksum_exemplo = {
        "0": 62,   // Volume 0 (0x00)
        "1": 97,   // Volume 1 (0x01)
        "64": 34,  // Volume 64 (0x40) - Valor hipotético
        "127": 1   // Volume 127 (0x7F)
    };
    
    // Converte para string pois as chaves do objeto JSON são strings
    return mapa_checksum_exemplo[valorVolume.toString()];
}


// 1. Função para carregar o JSON
async function carregarConfiguracoes() {
    try {
        const response = await fetch('cubebaby-sysex-map.json');
        
        // Verifica se a requisição foi bem-sucedida
        if (!response.ok) {
            throw new Error(`Erro HTTP: ${response.status}`);
        }
        
        // Converte o corpo da resposta para um objeto JavaScript
        sysExConfigs = await response.json();
        console.log("Configurações SysEx carregadas com sucesso.");

        // Depois de carregar o JSON, inicializamos o MIDI
        inicializarMIDI();
        
    } catch (error) {
        console.error("Erro ao carregar o arquivo JSON:", error);
        alert("Não foi possível carregar o arquivo de configuração SysEx. Verifique o caminho e o conteúdo.");
    }
}


// 2. Inicializa a Web MIDI API
function inicializarMIDI() {
    // Acessa a API e pede permissão para SysEx
    navigator.requestMIDIAccess({ sysex: true }) 
        .then(midiAccess => {
            // Pega o primeiro dispositivo de saída disponível (ajuste se necessário)
            const outputs = midiAccess.outputs.values();
            midiOutput = outputs.next().value;
            
            if (midiOutput) {
                console.log(`MIDI de Saída conectado a: ${midiOutput.name}`);
                conectarFader(); // Próximo passo: conectar o controle HTML
            } else {
                console.warn("Nenhum dispositivo MIDI de saída encontrado.");
            }
        })
        .catch(err => {
            console.error("Erro ao acessar MIDI (Permissão SysEx negada?):", err);
            alert("Acesso à Web MIDI API falhou. Certifique-se de usar um navegador compatível e de ter permitido o acesso SysEx.");
        });
}


// 3. Conecta o fader e configura o evento
function conectarFader() {
    const config = sysExConfigs ? sysExConfigs["volume_cubebaby"] : null;

    if (!config) {
        console.error("Configuração 'volume_cubebaby' não encontrada no JSON.");
        return;
    }

    const fader = document.getElementById(config.fader_id);

    if (fader) {
        fader.addEventListener('input', (event) => {
            const valorFader = parseInt(event.target.value); // Valor de 0 a 127
            
            // OBTÉM O CHECKSUM DO MAPA
            const checksum = getChecksumFromMap(valorFader); 
            
            // Monta a mensagem final: 
            // 1. Base da mensagem (sysex_base_parcial)
            // 2. Valor do Fader (Byte de Dados)
            // 3. Checksum (Byte de Controle)
            // 4. F7 (SysEx End)
            const mensagemSysEx = [
                ...config.sysex_base_parcial,
                valorFader, 
                checksum,   
                247         
            ];

            // Envia a mensagem SysEx
            if (midiOutput) {
                midiOutput.send(mensagemSysEx);
                // Opcional: Para fins de depuração
                // console.log(`Enviado Volume: ${valorFader}, Checksum: ${checksum}`);
            }
        });
        console.log("Fader conectado e pronto para enviar SysEx.");
    } else {
        console.warn(`Elemento HTML com ID '${config.fader_id}' não encontrado.`);
    }
}

// INÍCIO DO PROGRAMA: Chama a função para carregar o JSON
carregarConfiguracoes();