"use client";

import { Card } from "@/components/Card";
import { CLASSIFICATIONS } from "@/types";
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
  LineChart, Line, Legend
} from "recharts";
import { db } from "@/lib/db";
import { useLiveQuery } from "dexie-react-hooks";
import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";

interface Prediction {
  subjectId: number;
  subjectName: string;
  classification: string;
  avgScore: number;
  predictedScore: number;
  trend: "up" | "down" | "stable";
  efficiency: number;
  confidence: number;
  insight: string;
  history: { date: string; score: number }[];
}

export default function PredictionsPage() {
  const { user } = useAuth();
  const [isGenerating, setIsGenerating] = useState(false);
  const [analysisStatus, setAnalysisStatus] = useState("");
  const [hasGenerated, setHasGenerated] = useState(false);

  const predictions = useLiveQuery(async () => {
    if (!user) return [];
    const subjects = await db.subjects.where("studentId").equals(user.id).toArray();
    const performances = await db.performances.where("studentId").equals(user.id).toArray();

    return subjects.map(s => {
      const subPerfs = performances
        .filter(p => p.subjectId === s.id)
        .sort((a, b) => a.createdAt - b.createdAt);
      
      const scores = subPerfs.map(p => p.score);
      const avgScore = scores.length > 0
        ? scores.reduce((acc, curr) => acc + curr, 0) / scores.length
        : 0;
      
      // Simple trend calculation (comparing last half to first half)
      let trend: "up" | "down" | "stable" = "stable";
      let predictedScore = avgScore;
      
      if (scores.length >= 2) {
        const firstHalf = scores.slice(0, Math.floor(scores.length / 2));
        const lastHalf = scores.slice(Math.floor(scores.length / 2));
        const firstAvg = firstHalf.reduce((a, b) => a + b, 0) / firstHalf.length;
        const lastAvg = lastHalf.reduce((a, b) => a + b, 0) / lastHalf.length;
        
        if (lastAvg > firstAvg + 2) trend = "up";
        else if (lastAvg < firstAvg - 2) trend = "down";
        
        // Linear-ish projection
        const diff = lastAvg - firstAvg;
        predictedScore = Math.min(100, Math.max(0, lastAvg + (diff / 2)));
      }

      // Efficiency: score per study hour
      const totalHours = subPerfs.reduce((acc, curr) => acc + curr.studyHours, 0);
      const efficiency = totalHours > 0 ? (avgScore / (totalHours / subPerfs.length || 1)) : 0;

      // Confidence: more data = higher confidence
      const confidence = Math.min(95, (subPerfs.length * 15) + 20);

      let classification: string = CLASSIFICATIONS.AVERAGE;
      if (predictedScore < 60) classification = CLASSIFICATIONS.WEAK;
      else if (predictedScore >= 80) classification = CLASSIFICATIONS.STRONG;

      const insights = [
        `Based on ${subPerfs.length} data points, your performance in ${s.name} is ${trend}.`,
        trend === "up" ? "Positive momentum detected. Maintain current study habits." : 
        trend === "down" ? "Slight decline in scores. Consider reviewing recent topics." : "Consistent performance observed.",
        efficiency > 20 ? "High study efficiency. You grasp concepts quickly." : "Room for improvement in study efficiency."
      ];

      return {
        subjectId: s.id!,
        subjectName: s.name,
        classification,
        avgScore: Math.round(avgScore),
        predictedScore: Math.round(predictedScore),
        trend,
        efficiency: Math.round(efficiency * 10) / 10,
        confidence: Math.round(confidence),
        insight: insights.join(" "),
        history: subPerfs.map(p => ({
          date: new Date(p.createdAt).toLocaleDateString(),
          score: p.score
        }))
      };
    });
  }, [user]) || [];

  const runAnalysis = async () => {
    setIsGenerating(true);
    setAnalysisStatus("Initializing AI Engine...");
    await new Promise(r => setTimeout(r, 800));
    setAnalysisStatus("Analyzing historical trends...");
    await new Promise(r => setTimeout(r, 1200));
    setAnalysisStatus("Calculating subject correlation...");
    await new Promise(r => setTimeout(r, 1000));
    setAnalysisStatus("Finalizing predictions...");
    await new Promise(r => setTimeout(r, 600));
    setIsGenerating(false);
    setHasGenerated(true);
    setAnalysisStatus("");
  };

  const subjectCount = useLiveQuery(async () => {
    if (!user) return 0;
    return db.subjects.where("studentId").equals(user.id).count();
  }, [user]) || 0;
  const isLoading = predictions.length === 0 && subjectCount > 0;

  const getBarColor = (classification: string) => {
    switch (classification) {
      case CLASSIFICATIONS.WEAK: return "var(--color-error)";
      case CLASSIFICATIONS.AVERAGE: return "var(--color-warning)";
      case CLASSIFICATIONS.STRONG: return "var(--color-success)";
      default: return "var(--color-primary)";
    }
  };

  return (
    <div>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "30px", textAlign: "left" }}>
        <div>
          <h1 style={{ textAlign: "left", marginBottom: "5px" }}>AI Predictions</h1>
          <p className="subtitle">Forecasted academic standing based on current trends</p>
        </div>
        <button 
          onClick={runAnalysis} 
          disabled={isGenerating || subjectCount === 0}
          className="btn-primary"
          style={{ marginTop: "10px" }}
        >
          {isGenerating ? "Analyzing..." : "Generate AI Predictions"}
        </button>
      </header>

      {isGenerating && (
        <Card style={{ marginBottom: "20px", textAlign: "center", padding: "40px" }}>
          <div className="spinner" style={{ marginBottom: "15px" }}></div>
          <h3 style={{ color: "var(--color-primary)" }}>{analysisStatus}</h3>
          <p style={{ color: "var(--color-text-secondary)" }}>Our AI is processing your performance metrics...</p>
        </Card>
      )}

      {!isGenerating && !hasGenerated && (
        <Card style={{ textAlign: "center", padding: "60px 20px" }}>
          <div style={{ fontSize: "4rem", marginBottom: "20px" }}>🤖</div>
          <h2 style={{ fontSize: "2rem", marginBottom: "15px" }}>Unlock AI Insights</h2>
          <p style={{ color: "var(--color-text-secondary)", maxWidth: "600px", margin: "0 auto 30px", fontSize: "1.1rem" }}>
            Ready to see your projected performance? Our AI engine will analyze your scores, 
            study hours, and trend patterns to forecast your future academic standing.
          </p>
          <button 
            onClick={runAnalysis} 
            disabled={subjectCount === 0}
            className="btn-primary" 
            style={{ padding: "15px 40px", fontSize: "1.1rem" }}
          >
            {subjectCount === 0 ? "Add Subjects First" : "Start AI Analysis"}
          </button>
        </Card>
      )}

      {!isGenerating && hasGenerated && (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(400px, 1fr))", gap: "20px" }}>
            <Card title="Projected Scores vs Current Average">
              <div style={{ height: "300px", width: "100%" }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={predictions}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                    <XAxis dataKey="subjectName" stroke="var(--color-text-secondary)" />
                    <YAxis stroke="var(--color-text-secondary)" domain={[0, 100]} />
                    <Tooltip 
                      contentStyle={{ background: "var(--color-surface)", border: "1px solid var(--color-border)" }}
                      itemStyle={{ color: "var(--color-text-primary)" }}
                    />
                    <Legend />
                    <Bar dataKey="avgScore" name="Current Average (%)" fill="var(--color-primary)" opacity={0.4} />
                    <Bar dataKey="predictedScore" name="AI Projected (%)">
                      {predictions.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={getBarColor(entry.classification)} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card title="AI Intelligence Summary">
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%" }}>
                  <thead>
                    <tr>
                      <th>Subject</th>
                      <th>Trend</th>
                      <th>Efficiency</th>
                      <th>Confidence</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {predictions.length === 0 ? (
                      <tr>
                        <td colSpan={5} style={{ textAlign: "center", padding: "20px" }}>No data available.</td>
                      </tr>
                    ) : (
                      predictions.map((p) => (
                        <tr key={p.subjectId}>
                          <td style={{ fontWeight: "600" }}>{p.subjectName}</td>
                          <td>
                            <span style={{ 
                              color: p.trend === "up" ? "var(--color-success)" : p.trend === "down" ? "var(--color-error)" : "var(--color-text-secondary)",
                              display: "flex",
                              alignItems: "center",
                              gap: "4px"
                            }}>
                              {p.trend === "up" ? "▲" : p.trend === "down" ? "▼" : "●"}
                              {p.trend.toUpperCase()}
                            </span>
                          </td>
                          <td>{p.efficiency}x</td>
                          <td>{p.confidence}%</td>
                          <td>
                             <span style={{ 
                              color: getBarColor(p.classification),
                              fontWeight: "700",
                              fontSize: "0.85rem",
                              textTransform: "uppercase"
                            }}>
                              {p.classification}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>

          <div style={{ marginTop: "20px" }}>
             <Card title="Performance Trends (Historical)">
                <div style={{ height: "300px", width: "100%" }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                      <XAxis 
                        dataKey="date" 
                        allowDuplicatedCategory={false} 
                        stroke="var(--color-text-secondary)" 
                      />
                      <YAxis stroke="var(--color-text-secondary)" domain={[0, 100]} />
                      <Tooltip 
                         contentStyle={{ background: "var(--color-surface)", border: "1px solid var(--color-border)" }}
                         itemStyle={{ color: "var(--color-text-primary)" }}
                      />
                      <Legend />
                      {predictions.map((p, idx) => (
                        <Line 
                          key={p.subjectId}
                          data={p.history}
                          type="monotone"
                          dataKey="score"
                          name={p.subjectName}
                          stroke={`hsl(${(idx * 137.5) % 360}, 70%, 50%)`}
                          strokeWidth={2}
                          dot={{ r: 4 }}
                          activeDot={{ r: 6 }}
                        />
                      ))}
                    </LineChart>
                  </ResponsiveContainer>
                </div>
             </Card>
          </div>

          <div style={{ marginTop: "20px" }}>
            <h2 style={{ marginBottom: "20px" }}>AI Detailed Insights</h2>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "15px" }}>
              {predictions.map(p => (
                <Card key={p.subjectId} style={{ borderLeft: `5px solid ${getBarColor(p.classification)}`, margin: 0 }}>
                  <h3 style={{ margin: "0 0 10px 0", color: "var(--color-text-primary)" }}>{p.subjectName}</h3>
                  <p style={{ fontSize: "0.9rem", color: "var(--color-text-secondary)", lineHeight: "1.4", margin: 0 }}>
                    {p.insight}
                  </p>
                  <div style={{ marginTop: "12px", fontSize: "0.8rem", fontWeight: "600", color: "var(--color-primary)" }}>
                    AI Confidence: {p.confidence}%
                  </div>
                </Card>
              ))}
            </div>
          </div>
        </>
      )}

      <Card title="How it works" style={{ marginTop: "30px", background: "rgba(0, 123, 255, 0.05)" }}>
        <p style={{ color: "var(--color-text-secondary)", fontSize: "0.9rem", margin: 0 }}>
          Our Study Buddy AI uses <strong>trend analysis</strong> and <strong>efficiency metrics</strong> to analyze your study patterns. 
          By comparing your score trajectories with study hour intensity, we can project your future performance with increasing accuracy as you add more data.
        </p>
      </Card>
    </div>
  );
}
