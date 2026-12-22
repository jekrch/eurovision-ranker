/// <reference types="vite/client" />

interface ImportMetaEnv {
    readonly VITE_EUROVISION_API_URL?: string;
    readonly VITE_GOOGLE_CLIENT_ID?: string;
    readonly MODE: string;
    readonly DEV: boolean;
    readonly PROD: boolean;
}

interface ImportMeta {
    readonly env: ImportMetaEnv;
}
