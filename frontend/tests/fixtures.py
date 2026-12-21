"""Create synthetic test PDFs only, in the ignored local scratch folder."""
from pathlib import Path
import pymupdf as pdf
out = Path(__file__).resolve().parents[2] / ".tools"
out.mkdir(exist_ok=True)
doc = pdf.open()
page = doc.new_page()
page.insert_text((40,60),"Synthetic example 123")
page.add_text_annot((50,90),"Example")
widget = pdf.Widget()
widget.field_type = pdf.PDF_WIDGET_TYPE_TEXT
widget.field_name = "Sample"
widget.rect = pdf.Rect(50,120,200,155)
page.add_widget(widget)
doc.set_toc([[1,"Sample bookmark",1]])
doc.save(out/"fields.pdf")
doc.save(out/"locked.pdf",encryption=pdf.PDF_ENCRYPT_AES_256,owner_pw="testowner",user_pw="testread")
sign = pdf.Widget()
sign.field_name = "Example approval"
sign.field_type = pdf.PDF_WIDGET_TYPE_SIGNATURE
sign.rect = pdf.Rect(50,200,200,255)
page.add_widget(sign)
doc.save(out/"signature-field.pdf")
doc.close()