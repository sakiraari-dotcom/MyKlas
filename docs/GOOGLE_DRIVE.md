# Sandaran Google Drive (Advance)

1. Buka Google Cloud Console dan cipta projek, kemudian aktifkan **Google Drive API**.
2. Pergi ke OAuth consent screen: pilih External, gunakan skop `https://www.googleapis.com/auth/drive.file` sahaja, kemudian terbitkan.
3. Pergi ke Credentials › Create OAuth client ID › **Desktop app**. Salin Client ID dan Client secret ke `config.json` (`googleClientId`, `googleClientSecret`).

Cara ia berfungsi:
- MyKlas membuka pelayar untuk log masuk (PKCE dan pelayan loopback `127.0.0.1`).
- Skop `drive.file` bermaksud MyKlas hanya boleh melihat fail yang dibuatnya sendiri, dalam folder `MyKlas/Sandaran` dan `MyKlas/OPR`.
- Sandaran automatik dibuat sekali sehari bila ada internet. Guru juga boleh menekan **Sandar sekarang**.
