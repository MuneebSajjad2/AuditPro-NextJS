import { NextResponse } from "next/server";



export async function POST(request) {
    try {

        try {
        const body = await request.json();
        console.log("Received data:", body);
        return NextResponse.json({ message: "Data received successfully", body }, { status: 200 });
    }
    catch (error) {
        console.error("Error parsing JSON:", error);
        return NextResponse.json({ message: "Invalid JSON format", error: error.message }, { status: 400 });
    }

    } catch (error) {
        console.error("Error processing request:", error);
        return NextResponse.json({ message: "Error processing request", error: error.message }, { status: 500 });
    }
}



