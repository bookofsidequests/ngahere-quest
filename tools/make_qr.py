"""Regenerates qr.png for the live link. Needs: pip install qrcode pillow"""
import qrcode

URL = "https://bookofsidequests.github.io/ngahere-quest/"
qr = qrcode.QRCode(border=3, box_size=10, error_correction=qrcode.constants.ERROR_CORRECT_M)
qr.add_data(URL)
qr.make(fit=True)
qr.make_image(fill_color="#1d2b21", back_color="white").save("qr.png")
print("saved qr.png for", URL)
