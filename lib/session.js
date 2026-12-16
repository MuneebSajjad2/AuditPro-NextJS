import dbConnect from "./mongodb.js";
import { generateSessionToken, hashSessionToken } from "./session-token.js";
import Session from "../models/Session.js"


export const createSession = async (userId) => {
    const sessionToken = generateSessionToken();
    const tokenHash = hashSessionToken(sessionToken);
    const expiresAt = new Date(Date.now()+ 7 * 24 * 60 * 60 * 1000); // 7 days from now

    const session = new Session({
        user: userId,
        tokenHash,
        expiresAt,
    });
    await dbConnect();
    await session.save();
    return { sessionToken,
    expiresAt: session.expiresAt,};
};

