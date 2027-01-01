export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { registerLocalDev } = await import("./instrumentation-node");
    await registerLocalDev();
  }
}
