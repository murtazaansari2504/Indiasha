import os
from reportlab.lib.pagesizes import letter
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, HRFlowable
)
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib import colors
from reportlab.pdfgen import canvas
from reportlab.lib.units import inch

class NumberedCanvas(canvas.Canvas):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._saved_page_states = []

    def showPage(self):
        self._saved_page_states.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        num_pages = len(self._saved_page_states)
        for state in self._saved_page_states:
            self.__dict__.update(state)
            self.draw_page_decorations(num_pages)
            super().showPage()
        super().save()

    def draw_page_decorations(self, page_count):
        self.saveState()
        self.setFont("Helvetica", 9)
        self.setFillColor(colors.HexColor("#718096"))

        # Header (page 2+)
        if self._pageNumber > 1:
            self.drawString(54, 11 * inch - 36, "Abha AI Chatbot - Official User & Technical Manual")
            self.setStrokeColor(colors.HexColor("#E2E8F0"))
            self.setLineWidth(0.5)
            self.line(54, 11 * inch - 42, 8.5 * inch - 54, 11 * inch - 42)

        # Footer
        page_text = f"Page {self._pageNumber} of {page_count}"
        self.drawRightString(8.5 * inch - 54, 36, page_text)
        self.drawString(54, 36, "Confidential - RAG Health Assistant Guide")
        self.setStrokeColor(colors.HexColor("#E2E8F0"))
        self.setLineWidth(0.5)
        self.line(54, 48, 8.5 * inch - 54, 48)

        self.restoreState()

def build_pdf(filename="Chatbot_User_Manual.pdf"):
    doc = SimpleDocTemplate(
        filename,
        pagesize=letter,
        rightMargin=54,
        leftMargin=54,
        topMargin=54,
        bottomMargin=54
    )

    styles = getSampleStyleSheet()

    title_style = ParagraphStyle(
        'CoverTitle',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=24,
        leading=30,
        textColor=colors.HexColor('#1A365D'),
        alignment=1,
        spaceAfter=8
    )

    subtitle_style = ParagraphStyle(
        'CoverSubtitle',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=13,
        leading=16,
        textColor=colors.HexColor('#2B6CB0'),
        alignment=1,
        spaceAfter=15
    )

    h1_style = ParagraphStyle(
        'Heading1_Custom',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=15,
        leading=19,
        textColor=colors.HexColor('#1A365D'),
        spaceBefore=14,
        spaceAfter=6,
        keepWithNext=True
    )

    h2_style = ParagraphStyle(
        'Heading2_Custom',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=11.5,
        leading=14.5,
        textColor=colors.HexColor('#2B6CB0'),
        spaceBefore=10,
        spaceAfter=4,
        keepWithNext=True
    )

    body_style = ParagraphStyle(
        'Body_Custom',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=10,
        leading=14,
        textColor=colors.HexColor('#2D3748'),
        spaceAfter=8
    )

    callout_style = ParagraphStyle(
        'Callout',
        parent=styles['Normal'],
        fontName='Helvetica-Oblique',
        fontSize=9.5,
        leading=13.5,
        textColor=colors.HexColor('#2C5282'),
        backColor=colors.HexColor('#EBF8FF'),
        borderColor=colors.HexColor('#3182CE'),
        borderWidth=1,
        borderPadding=8,
        spaceBefore=6,
        spaceAfter=8,
        borderRadius=4
    )

    table_text = ParagraphStyle(
        'TableText',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=8.5,
        leading=11,
        textColor=colors.HexColor('#2D3748')
    )

    table_header = ParagraphStyle(
        'TableHeader',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=9,
        leading=12,
        textColor=colors.white
    )

    story = []

    # --- COVER ---
    story.append(Spacer(1, 10))
    story.append(Paragraph("Abha AI Chatbot User Manual", title_style))
    story.append(Paragraph("Comprehensive Guide to the Child & Parent Health RAG Assistant", subtitle_style))
    story.append(HRFlowable(width="100%", thickness=2, color=colors.HexColor("#3182CE"), spaceBefore=4, spaceAfter=12))

    story.append(Paragraph(
        "<b>Audience:</b> ASHA Workers, Parents, Healthcare Providers & Developers &middot; <b>Engine:</b> LangGraph, ChromaDB, Groq LLM",
        ParagraphStyle('Meta', parent=body_style, fontSize=9, alignment=1, spaceAfter=15)
    ))

    # --- 1. INTRODUCTION ---
    story.append(Paragraph("1. Introduction & Overview of Abha AI", h1_style))
    story.append(Paragraph(
        "<b>Abha AI</b> is a specialized Retrieval-Augmented Generation (RAG) chatbot built to answer child and maternal health, immunization schedules, and vaccine safety queries. Operating on official guidelines from <code>dataset_english.pdf</code>, Abha AI ensures that ASHA workers and parents receive instant, factually verified answers without medical hallucinations.",
        body_style
    ))

    # --- 2. ARCHITECTURE & WORKFLOW ---
    story.append(Paragraph("2. Architecture & LangGraph Workflow", h1_style))
    story.append(Paragraph(
        "Abha AI uses a state-managed graph workflow powered by <b>LangGraph</b>:",
        body_style
    ))
    story.append(Paragraph(
        "<b>User Input &rarr; Safety Screening &rarr; ChromaDB Semantic Retrieval &rarr; Groq LLM Generation &rarr; Sourced Response</b>",
        callout_style
    ))
    story.append(Paragraph(
        "&bull; <b>Sentence-Transformers (`all-MiniLM-L6-v2`):</b> Converts user queries into dense vector embeddings.<br/>"
        "&bull; <b>ChromaDB Vector Store:</b> Performs high-speed similarity search against pre-ingested chunks of official health guidelines.<br/>"
        "&bull; <b>Groq LLM (`openai/gpt-oss-120b`):</b> Generates context-bound responses with exact source citations.",
        body_style
    ))

    # --- 3. SAFETY GUARDRAILS & EMERGENCY PROTOCOLS ---
    story.append(Paragraph("3. Safety Guardrails & Emergency Protocols", h1_style))
    story.append(Paragraph(
        "Patient safety is the highest priority in Abha AI. The dedicated safety module (<code>safety.py</code>) operates rigorous pre-checks before any LLM generation:",
        body_style
    ))
    story.append(Paragraph(
        "&bull; <b>Medical Emergencies:</b> If a query mentions critical red-flag symptoms (e.g., severe breathing difficulty, blue lips, unresponsiveness, high fever in newborns), the chatbot instantly bypasses standard search and triggers an urgent emergency response prompting callers to dial <b>112</b> or <b>108</b>.<br/>"
        "&bull; <b>Prescription & Dosage Requests:</b> Prevents unauthorized medical prescriptions.<br/>"
        "&bull; <b>Similarity Distance Threshold (`MAX_DISTANCE = 0.75`):</b> If retrieved chunks do not closely match the query vector, the bot returns a safe disclaimer rather than guessing.",
        body_style
    ))

    # --- 4. HOW TO USE THE CHATBOT ---
    story.append(PageBreak())
    story.append(Paragraph("4. How to Use Abha AI (Web Widget & CLI)", h1_style))
    story.append(Paragraph(
        "Abha AI is accessible through two primary interfaces within the ImmuniTrack ecosystem:",
        body_style
    ))

    story.append(Paragraph("4.1 Web Chatbot Widget (`ChatbotWidget.jsx` / `/chatbot`)", h2_style))
    story.append(Paragraph(
        "&bull; Integrated directly into the React frontend as a floating widget and dedicated chat page.<br/>"
        "&bull; Type your health or immunization question into the input bar and press Enter.<br/>"
        "&bull; View real-time answers complete with source PDF chunk IDs (e.g., [S1, S2]).",
        body_style
    ))

    story.append(Paragraph("4.2 Terminal CLI Interface (`main.py`)", h2_style))
    story.append(Paragraph(
        "&bull; Located in <code>Child-Health-Chatbot/Child-Health-Chatbot</code>.<br/>"
        "&bull; Run <code>python main.py</code> to launch an interactive command-line terminal session for testing and evaluation.",
        body_style
    ))

    # --- 5. EXAMPLE PROMPTS & BEST PRACTICES ---
    story.append(Paragraph("5. Example Prompts & Best Practices", h1_style))
    story.append(Paragraph("Here are recommended query formats for optimal RAG retrieval:", body_style))

    prompt_data = [
        [Paragraph("<b>User Query Category</b>", table_header), Paragraph("<b>Example Query</b>", table_header), Paragraph("<b>Expected System Response</b>", table_header)],
        [Paragraph("Immunization Schedule", table_text), Paragraph("When should a baby receive the BCG vaccine?", table_text), Paragraph("Exact schedule details from official dataset with source citation.", table_text)],
        [Paragraph("Vaccine Side Effects", table_text), Paragraph("What are normal side effects after Pentavalent shot?", table_text), Paragraph("Verified guidance on mild fever and swelling management.", table_text)],
        [Paragraph("Missed Doses", table_text), Paragraph("What should I do if my child missed the measles dose?", table_text), Paragraph("Catch-up vaccination protocols from health guidelines.", table_text)],
        [Paragraph("Emergency Symptoms", table_text), Paragraph("My baby is struggling to breathe and turning blue!", table_text), Paragraph("Emergency alert prompting immediate call to 112 / 108.", table_text)],
    ]

    t_prompt = Table(prompt_data, colWidths=[1.5*inch, 2.3*inch, 3.2*inch])
    t_prompt.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), colors.HexColor('#1A365D')),
        ('ALIGN', (0,0), (-1,-1), 'LEFT'),
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
        ('BOTTOMPADDING', (0,0), (-1,-1), 4),
        ('TOPPADDING', (0,0), (-1,-1), 4),
        ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.white, colors.HexColor('#F7FAFC')]),
        ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor('#CBD5E0')),
    ]))
    story.append(t_prompt)
    story.append(Spacer(1, 10))

    # --- 6. TROUBLESHOOTING ---
    story.append(Paragraph("6. Technical Troubleshooting & FAQ", h1_style))
    story.append(Paragraph(
        "<b>Q: Chatbot returns 'I cannot answer this based on available guidelines'?</b><br/>"
        "&bull; The query topic is outside <code>dataset_english.pdf</code> or similarity distance exceeded 0.75.<br/>"
        "&bull; Ensure you have run <code>python ingest.py</code> to populate ChromaDB.<br/><br/>"
        "<b>Q: Groq API Key Errors?</b><br/>"
        "&bull; Verify <code>GROQ_API_KEY</code> is correctly set in <code>.env</code> and has active quota.",
        body_style
    ))

    doc.build(story, canvasmaker=NumberedCanvas)
    print(f"Successfully generated {filename}")

if __name__ == "__main__":
    build_pdf()
