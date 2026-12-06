// Páginas onde a pessoa pega uma chave ou faz um login, achadas pelo texto do passo do catálogo.
export const LINKS: [RegExp, string][] = [
  [/Configurações → Conectores|Conectores/, "https://claude.ai/settings/connectors"],
  [/platform\.tripo3d\.ai/, "https://platform.tripo3d.ai"],
  [/github\.com\/settings\/personal-access-tokens/, "https://github.com/settings/personal-access-tokens/new"],
  [/pixellab/i, "https://pixellab.ai"],
  [/elevenlabs\.io/i, "https://elevenlabs.io/app/settings/api-keys"],
]
