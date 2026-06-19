"use client";

import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { performanceSchema, PerformanceInput } from "@/types";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { db, Performance, Subject } from "@/lib/db";
import { useLiveQuery } from "dexie-react-hooks";
import { useAuth } from "@/hooks/useAuth";

type PerformanceWithSubject = Performance & { subject?: Subject };

export default function DataEntryPage() {
  const { user } = useAuth();
  const subjects = useLiveQuery(() => {
    if (!user) return [];
    return db.subjects.where("studentId").equals(user.id).toArray();
  }, [user]);
  const history = useLiveQuery(async () => {
    if (!user) return [];
    const perfs = await db.performances
      .where("studentId").equals(user.id)
      .reverse()
      .sortBy("createdAt");
    // Resolve subjects
    const enriched = await Promise.all(perfs.map(async (p) => ({
      ...p,
      subject: await db.subjects.get(p.subjectId)
    })));
    return enriched;
  }, [user]);

  const isLoading = subjects === undefined || history === undefined;

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<PerformanceInput>({
    resolver: zodResolver(performanceSchema) as any,
    defaultValues: {
      subjectId: "" as any,
      score: 0,
      studyHours: 0,
    }
  });

  const onSubmit = async (data: PerformanceInput) => {
    if (!user) return;
    try {
      await db.performances.add({
        ...data,
        studentId: user.id,
        createdAt: Date.now(),
      });
      reset();
    } catch (error) {
      console.error("Failed to save record", error);
    }
  };

  const handleClearAll = async () => {
    if (!user) return;
    if (confirm("Are you sure you want to delete all your performance records? This action cannot be undone.")) {
      try {
        await db.performances.where("studentId").equals(user.id).delete();
      } catch (error) {
        console.error("Failed to clear records", error);
      }
    }
  };

  const handleDelete = async (id: number | undefined) => {
    if (!id) return;
    if (confirm("Delete this record?")) {
      try {
        await db.performances.delete(id);
      } catch (error) {
        console.error("Failed to delete record", error);
      }
    }
  };

  return (
    <div>
      <header>
        <h1>Data Entry</h1>
        <p className="subtitle">Log your study hours and exam scores</p>
      </header>

      <Card title="Log New Performance">
        <form onSubmit={handleSubmit(onSubmit)} className="auth-form" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", display: "grid", gap: "15px" }}>
          <div>
            <select 
              {...register("subjectId")}
              style={{ 
                background: "var(--color-background)", 
                border: "1px solid var(--color-border)", 
                color: "var(--color-text-primary)", 
                padding: "12px", 
                borderRadius: "8px",
                width: "100%"
              }}
            >
              <option value="">Select Subject</option>
              {subjects?.map(s => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            {errors.subjectId && <p className="error-message" style={{ marginTop: "5px" }}>{errors.subjectId.message}</p>}
          </div>
          <div>
            <Input {...register("score")} type="number" placeholder="Score (0-100)" />
            {errors.score && <p className="error-message" style={{ marginTop: "5px" }}>{errors.score.message}</p>}
          </div>
          <div>
            <Input {...register("studyHours")} type="number" step="0.5" placeholder="Study Hours" />
            {errors.studyHours && <p className="error-message" style={{ marginTop: "5px" }}>{errors.studyHours.message}</p>}
          </div>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Saving..." : "Save Record"}
          </Button>
        </form>
      </Card>

      <Card title="Recent History" style={{ marginTop: "20px" }}>
        <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "15px" }}>
          <Button 
            variant="logout" 
            onClick={handleClearAll}
            disabled={!history || history.length === 0}
            style={{ fontSize: "0.85rem", padding: "8px 15px" }}
          >
            🗑️ Clear All History
          </Button>
        </div>
        {isLoading ? (
          <p>Loading history...</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ marginTop: "10px", width: "100%" }}>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Subject</th>
                  <th>Score</th>
                  <th>Study Hours</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {!history || history.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ textAlign: "center", padding: "20px" }}>No records found.</td>
                  </tr>
                ) : (
                  history.map((h) => (
                    <tr key={h.id}>
                      <td>{new Date(h.createdAt).toLocaleDateString()}</td>
                      <td>{h.subject?.name || "Deleted Subject"}</td>
                      <td style={{ 
                        color: h.score >= 70 ? "var(--color-success)" : 
                               h.score >= 50 ? "var(--color-warning)" : 
                               "var(--color-error)" 
                      }}>
                        {h.score}%
                      </td>
                      <td>{h.studyHours} hrs</td>
                      <td>
                        <Button 
                          variant="delete" 
                          onClick={() => handleDelete(h.id)}
                          style={{ padding: "5px" }}
                          title="Delete Record"
                        >
                          🗑️
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
