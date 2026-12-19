/**
 * Katta fayl (video) yuborish: `fetch` yuklanish foizini bermaydi, shuning
 * uchun `XMLHttpRequest`. Javob JSON bo'lmasa (nginx 413 HTML sahifasi kabi)
 * `data` — `null`, holat kodi esa baribir qaytadi.
 */

export type UploadResult = { status: number; data: unknown };

export type UploadHandle = {
    promise: Promise<UploadResult>;
    /** Yuborishni to'xtatish — `promise` `UploadAborted` bilan rad etiladi */
    abort: () => void;
};

export class UploadAborted extends Error {
    constructor() {
        super("Yuklash to'xtatildi.");
        this.name = "UploadAborted";
    }
}

export class UploadNetworkError extends Error {
    constructor() {
        super("Tarmoqda xatolik.");
        this.name = "UploadNetworkError";
    }
}

export function uploadForm(
    url: string,
    method: "POST" | "PATCH",
    body: FormData,
    onProgress: (percent: number) => void,
): UploadHandle {
    const request = new XMLHttpRequest();
    const promise = new Promise<UploadResult>((resolve, reject) => {
        request.open(method, url);
        request.setRequestHeader("Accept", "application/json");
        request.upload.onprogress = (event) => {
            if (event.lengthComputable && event.total > 0) {
                onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
            }
        };
        request.onload = () => {
            let data: unknown = null;
            try {
                data = request.responseText ? JSON.parse(request.responseText) : null;
            } catch {
                data = null;
            }
            resolve({ status: request.status, data });
        };
        request.onerror = () => reject(new UploadNetworkError());
        request.onabort = () => reject(new UploadAborted());
        request.send(body);
    });
    return { promise, abort: () => request.abort() };
}
