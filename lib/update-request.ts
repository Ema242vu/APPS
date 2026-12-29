export const UPDATE_REQUEST_GROUP_URL =
  "https://chat.whatsapp.com/IfQosBBxkQd43vZJ5yHYHs?s=cl&p=a&iam=2";

export function buildUpdateRequestMessage(appName: string, appVersion?: string): string {
  return `Hola 👋, quiero pedir la actualización de ${appName}${appVersion ? ` (versión actual: ${appVersion})` : ""}. ¿La pueden subir a la web? Gracias.`;
}

export function buildUpdateRequestUrl(appName: string, appVersion?: string): string {
  const message = buildUpdateRequestMessage(appName, appVersion);
  return `${UPDATE_REQUEST_GROUP_URL}&text=${encodeURIComponent(message)}`;
}
