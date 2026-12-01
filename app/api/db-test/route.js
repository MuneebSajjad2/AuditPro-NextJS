import dbConnect from "../../../lib/mongodb";

export async function GET() {
  try {
    await dbConnect();
    return new Response("Connected to MongoDB", { status: 200 });
  } catch (error) {
    console.error("Error connecting to MongoDB:", error);
    return new Response("Failed to connect to MongoDB", { status: 500 });
  }
}
