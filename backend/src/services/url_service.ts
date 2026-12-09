import { generateShortId } from "../utils/shortId.js";
import { saveUrlDB } from "../dao/url_dao.js";
import { ExpressError } from "../utils/expressError.js";
import type { CreateUrlRecord } from "../types/url_types.js";

export const createUrlService = async (Url: CreateUrlRecord, customAlias?: string): Promise<string> => {
    let shortId: string = "";
    //CUSTOM URL
    if (customAlias) {
        shortId = customAlias;
        try {
            const savedUrl = await saveUrlDB(Url, shortId);
            return savedUrl.shortId;
        } catch (error: any) {
            // E11000 is the MongoDB duplicate key error code
            if (error.code === 11000) {
                throw new ExpressError("Custom alias already in use", 409);
            }
            throw error;
        }
    } else {
        // Default: Generate sequential Base62 Snowflake ID with jittered retry on E11000
        // (protects stateless serverless containers sharing static SNOWFLAKE_MACHINE_ID)
        const MAX_SNOWFLAKE_RETRIES = 3;
        for (let attempt = 0; attempt < MAX_SNOWFLAKE_RETRIES; attempt++) {
            shortId = generateShortId();
            try {
                const savedUrl = await saveUrlDB(Url, shortId);
                return savedUrl.shortId;
            } catch (error: any) {
                if (error?.code === 11000 && attempt < MAX_SNOWFLAKE_RETRIES - 1) {
                    await new Promise((resolve) =>
                        setTimeout(resolve, 1 + Math.floor(Math.random() * 4))
                    );
                    continue;
                }
                throw error;
            }
        }
        throw new ExpressError("Failed to generate a unique short ID", 500);
    }
};
