export interface AppConfig {
    port: number;
    dbPath: string;
    corsOrigin: string;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
    const portRaw =env.PORT?.trim() || '3000';
    const port = Number(portRaw);

    if(!Number.isInteger(port) || port < 1 || port > 65535) {
        throw new RangeError(`Invalid PORT "${portRaw}". Must be an integer between 1 and 65535.`)
    }

    const dbPath = env.DB_PATH?.trim() || './data/order-engine.db';
    const corsOrigin = env.CORS_ORIGIN?.trim() || '*';

    return {
        port,
        dbPath,
        corsOrigin
    };
}
