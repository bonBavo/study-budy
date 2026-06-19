import { NextResponse } from "next/server";
import { CLASSIFICATIONS } from "@/types";
import { jwtVerify } from "jose";
import { cookies } from "next/headers";

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || 'fallback_secret'
);

async function getUserId() {
  const cookieStore = await cookies();
  const token = cookieStore.get('session')?.value;
  if (!token) return null;
  
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
    return payload.userId as string;
  } catch (e) {
    return null;
  }
}

export async function GET() {
  try {
    const { prisma } = await import("@/lib/prisma");
    const userId = await getUserId();
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const subjects = await prisma.subject.findMany({
      where: { studentId: userId },
      include: {
        performances: {
          orderBy: { createdAt: "desc" },
          take: 5
        }
      }
    });

    const recommendations = subjects.map((subject: typeof subjects[0]) => {
      const perfs = subject.performances;
      const avgScore = perfs.length > 0 
        ? perfs.reduce((acc, curr) => acc + curr.score, 0) / perfs.length 
        : 0;
      
      let classification: string = CLASSIFICATIONS.AVERAGE;
      let recommendedHours = subject.difficulty * 2; // Base hours

      if (avgScore < 60) {
        classification = CLASSIFICATIONS.WEAK;
        recommendedHours *= 2; // Double hours for weak subjects
      } else if (avgScore > 85) {
        classification = CLASSIFICATIONS.STRONG;
        recommendedHours *= 0.75; // Reduce hours for strong subjects
      }

      return {
        subjectId: subject.id,
        subjectName: subject.name,
        classification,
        recommendedHours: Math.round(recommendedHours * 10) / 10,
        avgScore: Math.round(avgScore)
      };
    });

    return NextResponse.json(recommendations);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Failed to generate recommendations" }, { status: 500 });
  }
}
