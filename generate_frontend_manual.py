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
            self.drawString(54, 11 * inch - 36, "ImmuniTrack (INDIAsha) - Frontend Web App User Manual")
            self.setStrokeColor(colors.HexColor("#E2E8F0"))
            self.setLineWidth(0.5)
            self.line(54, 11 * inch - 42, 8.5 * inch - 54, 11 * inch - 42)

        # Footer
        page_text = f"Page {self._pageNumber} of {page_count}"
        self.drawRightString(8.5 * inch - 54, 36, page_text)
        self.drawString(54, 36, "Official ASHA & Administrator Web App Guide")
        self.setStrokeColor(colors.HexColor("#E2E8F0"))
        self.setLineWidth(0.5)
        self.line(54, 48, 8.5 * inch - 54, 48)

        self.restoreState()

def build_pdf(filename="Frontend_User_Manual.pdf"):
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
    story.append(Paragraph("ImmuniTrack Frontend User Manual", title_style))
    story.append(Paragraph("Complete Guide to Navigating & Using the ImmuniTrack Web Application", subtitle_style))
    story.append(HRFlowable(width="100%", thickness=2, color=colors.HexColor("#3182CE"), spaceBefore=4, spaceAfter=12))

    story.append(Paragraph(
        "<b>Audience:</b> ASHA Workers, ANMs, Healthcare Providers & District Administrators &middot; <b>Platform:</b> React 18 / Tailwind CSS Web App",
        ParagraphStyle('Meta', parent=body_style, fontSize=9, alignment=1, spaceAfter=15)
    ))

    # --- 1. INTRODUCTION & ACCESS ---
    story.append(Paragraph("1. Introduction & Accessing the Website", h1_style))
    story.append(Paragraph(
        "<b>ImmuniTrack</b> features a modern, responsive React web application designed for ease of use by field workers and healthcare administrators. Whether accessed via mobile tablet or desktop browser in rural health centers, the interface provides instant access to child health records, predictive risk tiers, priority task lists, and interactive analytics.",
        body_style
    ))
    story.append(Paragraph(
        "<b>System Access Steps:</b><br/>"
        "1. Open your web browser (Chrome, Firefox, Safari, or Edge).<br/>"
        "2. Navigate to the deployed URL or local development server (default: <code>http://localhost:5173</code>).<br/>"
        "3. Log in using your assigned credentials on the secure login screen.",
        body_style
    ))

    # --- 2. AUTHENTICATION & LANDING ---
    story.append(Paragraph("2. Authentication & Public Portal", h1_style))
    story.append(Paragraph(
        "When first visiting ImmuniTrack, you will encounter the public landing page highlighting key features of the INDIAsha initiative. Click <b>Login</b> to access the secure portal.",
        body_style
    ))
    story.append(Paragraph(
        "<b>Login Credentials:</b><br/>"
        "&bull; Enter your ASHA ID or healthcare worker email and secure password.<br/>"
        "&bull; Upon successful authentication, the React Router redirects you directly to the main <b>Dashboard</b> inside the app layout.",
        callout_style
    ))

    # --- 3. DASHBOARD NAVIGATION ---
    story.append(Paragraph("3. Dashboard & Real-Time Analytics", h1_style))
    story.append(Paragraph(
        "The Dashboard serves as your central home screen upon logging in. It aggregates district health metrics into clean visual cards and Recharts visualizations:",
        body_style
    ))
    story.append(Paragraph(
        "&bull; <b>Total Registered Children:</b> Displays total active child profiles under your jurisdiction.<br/>"
        "&bull; <b>Immunization Completion Rate:</b> Percentage of fully vaccinated children.<br/>"
        "&bull; <b>Risk Distribution Chart:</b> Visual breakdown of High (Red), Medium (Yellow), and Low (Green) risk children.<br/>"
        "&bull; <b>Vaccine Stock & Expiry Timelines:</b> Tracks available vaccine vials and warns against expired stock.<br/>"
        "&bull; <b>Weekly Activity Chart:</b> Tracks completed home visits and pending tasks week-over-week.",
        body_style
    ))

    # --- 4. REGISTERING A CHILD & RISK SCORING ---
    story.append(PageBreak())
    story.append(Paragraph("4. Registering a Child & ML Risk Scoring", h1_style))
    story.append(Paragraph(
        "To add a new child to the tracking system, click <b>Add Child</b> in the sidebar navigation. Fill out the comprehensive registration form:",
        body_style
    ))

    reg_data = [
        [Paragraph("<b>Form Field</b>", table_header), Paragraph("<b>Description / Input Type</b>", table_header), Paragraph("<b>Impact on Dropout Risk</b>", table_header)],
        [Paragraph("Child Full Name", table_text), Paragraph("Text input (e.g., Aarav Sharma)", table_text), Paragraph("Patient identification.", table_text)],
        [Paragraph("Date of Birth", table_text), Paragraph("Date picker", table_text), Paragraph("Determines exact vaccination due dates.", table_text)],
        [Paragraph("Parent / Guardian Name", table_text), Paragraph("Text input", table_text), Paragraph("Contact reference.", table_text)],
        [Paragraph("Contact Number", table_text), Paragraph("Phone number (+91 format)", table_text), Paragraph("Used for automated Twilio SMS & Voice alerts.", table_text)],
        [Paragraph("Missed Doses", table_text), Paragraph("Numeric count", table_text), Paragraph("High penalty (+0.45 max) if > 0.", table_text)],
        [Paragraph("Late Doses", table_text), Paragraph("Numeric count", table_text), Paragraph("Moderate penalty (+0.24 max) if > 0.", table_text)],
        [Paragraph("Hospital Distance", table_text), Paragraph("Distance in kilometers", table_text), Paragraph("Adds risk if > 7.0 km (+0.15).", table_text)],
        [Paragraph("ANC Visits", table_text), Paragraph("Antenatal care visit count", table_text), Paragraph("Adds risk if < 4 visits (+0.10).", table_text)],
        [Paragraph("Birth Location", table_text), Paragraph("Dropdown (Hospital vs Home)", table_text), Paragraph("Home delivery adds +0.10 penalty.", table_text)],
        [Paragraph("Mother's Education", table_text), Paragraph("Dropdown / Years", table_text), Paragraph("< 8 years adds +0.08 penalty.", table_text)],
    ]

    t_reg = Table(reg_data, colWidths=[1.5*inch, 2.3*inch, 3.2*inch])
    t_reg.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), colors.HexColor('#1A365D')),
        ('ALIGN', (0,0), (-1,-1), 'LEFT'),
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
        ('BOTTOMPADDING', (0,0), (-1,-1), 4),
        ('TOPPADDING', (0,0), (-1,-1), 4),
        ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.white, colors.HexColor('#F7FAFC')]),
        ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor('#CBD5E0')),
    ]))
    story.append(t_reg)
    story.append(Spacer(1, 8))

    story.append(Paragraph(
        "Upon submitting the form, the backend machine learning model instantly calculates the child's dropout probability and assigns a color-coded risk badge: <b>High Risk (Red)</b>, <b>Medium Risk (Yellow)</b>, or <b>Low Risk (Green)</b>.",
        body_style
    ))

    # --- 5. PRIORITY QUEUE & TASKS ---
    story.append(Paragraph("5. Priority Queue & Field Tasks Management", h1_style))
    story.append(Paragraph(
        "The <b>Priority List</b> page automatically ranks all registered children by their risk tier and exact dropout probability. ASHA workers use this view to decide which families to visit first.",
        body_style
    ))
    story.append(Paragraph(
        "<b>Tasks Management (`/tasks`):</b><br/>"
        "&bull; Automatically generates follow-up tasks for High and Medium risk children.<br/>"
        "&bull; View task status (Pending vs. Completed).<br/>"
        "&bull; Click <b>Mark Complete</b> once a home visit is successfully finished.<br/>"
        "&bull; Click <b>Export Tasks CSV</b> to download a complete spreadsheet of tasks for offline reporting.",
        body_style
    ))

    # --- 6. VACCINATION TIMELINE ---
    story.append(Paragraph("6. Vaccination Timeline & Dose Tracking", h1_style))
    story.append(Paragraph(
        "Clicking on any child record opens their detailed profile page featuring the <b>Vaccination Timeline</b>. This visual tracker outlines every required immunization milestone (BCG, OPV, Pentavalent, Measles, MMR, DPT booster).",
        body_style
    ))
    story.append(Paragraph(
        "&bull; <b>Status Badges:</b> Easily distinguish between <b>Completed</b>, <b>Due</b>, and <b>Missed</b> doses.<br/>"
        "&bull; <b>Mark Vaccination Complete:</b> Click the action button next to a due vaccine to record administration date and update records instantly.",
        body_style
    ))

    # --- 7. ANALYTICS & SETTINGS ---
    story.append(PageBreak())
    story.append(Paragraph("7. Analytics, Settings & Profile", h1_style))
    story.append(Paragraph(
        "<b>Analytics Page (`/analytics`):</b><br/>"
        "Provides in-depth graphs and completion metrics across administrative zones, helping supervisors allocate medical supplies and staff effectively.",
        body_style
    ))
    story.append(Paragraph(
        "<b>Settings & Profile (`/settings`, `/profile`):</b><br/>"
        "Manage your ASHA worker profile details, update notification preferences, and configure automated alert triggers.",
        body_style
    ))

    # --- 8. FIELD WORKER TIPS ---
    story.append(Paragraph("8. ASHA Worker Field Checklist & Best Practices", h1_style))
    story.append(Paragraph(
        "&bull; <b>Daily Check:</b> Open the Priority List every morning to review High Risk children needing home visits.<br/>"
        "&bull; <b>Offline Sync:</b> Ensure task completions are marked when network connectivity is available.<br/>"
        "&bull; <b>Parent Communication:</b> Use the app's SMS and Voice call alert triggers to remind parents 2 days prior to scheduled appointments.<br/>"
        "&bull; <b>Abha AI Integration:</b> If parents ask complex health questions during visits, use the integrated chatbot widget for instant guidance.",
        callout_style
    ))

    doc.build(story, canvasmaker=NumberedCanvas)
    print(f"Successfully generated {filename}")

if __name__ == "__main__":
    build_pdf()
