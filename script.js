/* -----------------------------------------------------------
   PATHFINDER AI PLATFORM - MASTER JAVASCRIPT DOSYASI
   Versiyon: 3.5 (Final Release - Scroll Fix & Enhanced Engine)
   Yazar: Pathfinder Dev Team
   ----------------------------------------------------------- */

document.addEventListener("DOMContentLoaded", () => {
    
    console.log("Pathfinder Sistemi ve Oyun Motoru Yüklendi...");

    /* ==========================================================
       BÖLÜM 1: UI VE SLIDER MEKANİZMALARI
       ========================================================== */

    // --- 1.1 HERO SLIDER (Yazı Geçişleri) ---
    const slides = document.querySelectorAll('.text-slide');
    if (slides.length > 0) {
        let currentSlide = 0;
        const slideInterval = 5000; // 5 saniye bekleme süresi

        function nextSlide() {
            // Mevcut aktif slaytın sınıfını kaldır
            slides[currentSlide].classList.remove('active');
            
            // Bir sonraki slayta geç (Modülo işlemi ile döngü sağlar)
            currentSlide = (currentSlide + 1) % slides.length;
            
            // Yeni slayta aktif sınıfını ekle
            slides[currentSlide].classList.add('active');
        }

        // Otomatik döngüyü başlat
        setInterval(nextSlide, slideInterval);
    }

    // --- 1.2 S.S.S. ACCORDION (Açılır/Kapanır Sorular) ---
    const faqItems = document.querySelectorAll('.faq-item');
    if (faqItems.length > 0) {
        faqItems.forEach(item => {
            const header = item.querySelector('.faq-header');
            header.addEventListener('click', () => {
                // Diğer tüm açık olanları kapat (Opsiyonel UX tercihi)
                faqItems.forEach(i => {
                    if (i !== item) i.classList.remove('active');
                });
                // Tıklanan öğeyi aç veya kapat
                item.classList.toggle('active');
            });
        });
    }

    // --- 1.3 İLETİŞİM FORMU VALİDASYONU ---
    const contactForm = document.querySelector('.modern-form');
    if (contactForm) {
        const submitBtn = contactForm.querySelector('.btn-submit');
        
        if(submitBtn) {
            submitBtn.addEventListener('click', (e) => {
                e.preventDefault(); // Sayfa yenilemeyi engelle
                
                const inputs = contactForm.querySelectorAll('input, textarea');
                let isValid = true;

                // Basit boş alan kontrolü
                inputs.forEach(input => {
                    if (!input.value.trim()) {
                        isValid = false;
                        input.style.border = "1px solid #FF6B6B"; // Hata rengi
                        
                        // 2 saniye sonra rengi düzelt
                        setTimeout(() => {
                            input.style.border = "1px solid #e0e0e0";
                        }, 2000);
                    }
                });

                if (isValid) {
                    // Başarılı gönderim simülasyonu
                    submitBtn.innerHTML = 'GÖNDERİLDİ <i class="fas fa-check"></i>';
                    submitBtn.style.background = "#00C4CC";
                    alert("Mesajınız başarıyla bize ulaştı. En kısa sürede döneceğiz.");
                    contactForm.reset();
                    
                    // Butonu eski haline getir
                    setTimeout(() => {
                        submitBtn.innerHTML = 'GÖNDER <i class="fas fa-paper-plane"></i>';
                        submitBtn.style.background = ""; // CSS'teki orijinal haline döner
                    }, 3000);
                } else {
                    alert("Lütfen tüm alanları eksiksiz doldurun.");
                }
            });
        }
    }

    /* ==========================================================
       BÖLÜM 2: GELİŞMİŞ OYUN MOTORU (CANVAS)
       ========================================================== */
    
    const canvas = document.getElementById("gameCanvas");
    
    // Sadece oyun sayfasındaysak bu kodlar çalışsın
    if (canvas) {
        const ctx = canvas.getContext("2d");
        
        // --- 2.1 OYUN AYARLARI VE DEĞİŞKENLER ---
        canvas.width = 800;
        canvas.height = 450;

        let gameState = "MENU"; // Durumlar: MENU, PLAYING, PAUSED, GAMEOVER
        let score = 0;
        let highScore = localStorage.getItem('pathfinder_highscore') || 0;
        let frames = 0;
        let gameSpeed = 5;
        let difficultyMultiplier = 1;

        // --- 2.2 SES EFEKTLERİ (Hazırlık) ---
        // Not: Tarayıcı politikaları gereği sesler kullanıcı etkileşimi olmadan çalmaz.
        const sounds = {
            score: new Audio(), // Ses dosyası yolu eklenebilir
            crash: new Audio()
        };

        // --- 2.3 OYUN NESNELERİ (SINIFLAR) ---

        // Oyuncu Sınıfı
        class Player {
            constructor() {
                this.x = 50;
                this.y = 200;
                this.w = 40;
                this.h = 40;
                this.color = "#00C4CC"; // Pathfinder Turkuazı
                this.dy = 0;
                this.smoothness = 0.1;
            }

            draw() {
                // Oyuncu Gölgelendirme (Neon Efekti)
                ctx.shadowBlur = 15;
                ctx.shadowColor = this.color;
                ctx.fillStyle = this.color;
                
                ctx.beginPath();
                // Modern yuvarlatılmış kare
                if (ctx.roundRect) {
                    ctx.roundRect(this.x, this.y, this.w, this.h, 8);
                } else {
                    ctx.rect(this.x, this.y, this.w, this.h);
                }
                ctx.fill();
                ctx.shadowBlur = 0; // Efekti diğer objelere bulaştırma
                
                // İç Detay (Göz benzeri yapı)
                ctx.fillStyle = "#ffffff";
                ctx.beginPath();
                ctx.arc(this.x + 25, this.y + 15, 5, 0, Math.PI * 2);
                ctx.fill();
            }

            update() {
                // Sınır Kontrolleri (Canvas dışına çıkamasın)
                if (this.y < 0) this.y = 0;
                if (this.y + this.h > canvas.height) this.y = canvas.height - this.h;
            }
        }

        // Parçacık Sınıfı (Patlama Efektleri İçin)
        class Particle {
            constructor(x, y, color) {
                this.x = x;
                this.y = y;
                this.size = Math.random() * 5 + 3;
                this.speedX = Math.random() * 6 - 3; // Rastgele yatay hız
                this.speedY = Math.random() * 6 - 3; // Rastgele dikey hız
                this.color = color;
                this.life = 100; // Ömür (0 olunca silinir)
            }
            update() {
                this.x += this.speedX;
                this.y += this.speedY;
                this.life -= 2; // Ömrü azalt
                this.size *= 0.95; // Giderek küçül
            }
            draw() {
                ctx.fillStyle = this.color;
                ctx.globalAlpha = this.life / 100; // Ömür azaldıkça şeffaflaş
                ctx.beginPath();
                ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
                ctx.fill();
                ctx.globalAlpha = 1.0;
            }
        }

        // Arkaplan Yıldız Sınıfı (Parallax Efekt)
        class Star {
            constructor() {
                this.x = Math.random() * canvas.width;
                this.y = Math.random() * canvas.height;
                this.size = Math.random() * 2;
                this.speed = Math.random() * 0.5 + 0.1;
            }
            update() {
                this.x -= this.speed;
                // Ekrandan çıkarsa başa sar
                if (this.x < 0) {
                    this.x = canvas.width;
                    this.y = Math.random() * canvas.height;
                }
            }
            draw() {
                ctx.fillStyle = "rgba(255, 255, 255, 0.6)";
                ctx.beginPath();
                ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        // Yüzen Puan Yazısı Sınıfı
        class FloatingText {
            constructor(text, x, y) {
                this.text = text;
                this.x = x;
                this.y = y;
                this.life = 50;
                this.opacity = 1;
            }
            update() {
                this.y -= 1; // Yukarı doğru süzülme
                this.life--;
                this.opacity = this.life / 50;
            }
            draw() {
                ctx.globalAlpha = this.opacity;
                ctx.fillStyle = "#FFD700"; // Altın Sarısı
                ctx.font = "bold 20px Arial";
                ctx.fillText(this.text, this.x, this.y);
                ctx.globalAlpha = 1.0;
            }
        }

        // --- 2.4 YÖNETİCİ DİZİLER ---
        const player = new Player();
        let obstacles = [];
        let points = [];
        let particles = [];
        let stars = [];
        let floatTexts = [];

        // Yıldızları bir kere oluştur
        for(let i=0; i<50; i++) {
            stars.push(new Star());
        }

        // --- 2.5 NESNE YÖNETİM FONKSİYONLARI ---

        function handleObstacles() {
            // Zorluk seviyesine göre engel sıklığı
            let frameRate = Math.floor(60 / difficultyMultiplier);
            if (frameRate < 20) frameRate = 20; // Çok hızlanmasını engelle

            if (frames % frameRate === 0) {
                let size = Math.random() * 30 + 30; // 30px ile 60px arası
                obstacles.push({
                    x: canvas.width,
                    y: Math.random() * (canvas.height - size),
                    w: size,
                    h: size,
                    color: "#FF6B6B" // Pathfinder Turuncusu
                });
            }

            for (let i = 0; i < obstacles.length; i++) {
                obstacles[i].x -= gameSpeed;
                
                // Çizim
                ctx.fillStyle = obstacles[i].color;
                // Engellere hafif bir desen ekle
                ctx.fillRect(obstacles[i].x, obstacles[i].y, obstacles[i].w, obstacles[i].h);
                ctx.strokeStyle = "#fff";
                ctx.strokeRect(obstacles[i].x, obstacles[i].y, obstacles[i].w, obstacles[i].h);

                // ÇARPIŞMA KONTROLÜ (AABB Algorithm)
                if (player.x < obstacles[i].x + obstacles[i].w &&
                    player.x + player.w > obstacles[i].x &&
                    player.y < obstacles[i].y + obstacles[i].h &&
                    player.y + player.h > obstacles[i].y) {
                    
                    // Efekt oluştur
                    createExplosion(player.x + player.w/2, player.y + player.h/2, "#FF6B6B");
                    gameOver();
                }

                // Ekrandan çıktıysa sil (Performans için)
                if (obstacles[i].x + obstacles[i].w < 0) {
                    obstacles.splice(i, 1);
                    i--;
                }
            }
        }

        function handlePoints() {
            if (frames % 45 === 0) {
                points.push({
                    x: canvas.width,
                    y: Math.random() * (canvas.height - 20),
                    r: 10,
                    color: "#FFFFFF",
                    pulse: 0
                });
            }

            for (let i = 0; i < points.length; i++) {
                points[i].x -= gameSpeed;
                points[i].pulse += 0.1;

                // Çizim (Parlayan ve Nefes Alan Daire)
                ctx.beginPath();
                let pulseSize = points[i].r + Math.sin(points[i].pulse) * 2;
                ctx.arc(points[i].x, points[i].y, pulseSize, 0, Math.PI * 2);
                ctx.fillStyle = points[i].color;
                ctx.shadowBlur = 10;
                ctx.shadowColor = "white";
                ctx.fill();
                ctx.shadowBlur = 0;

                // MESAFE KONTROLÜ (Daire Çarpışması)
                let dx = player.x - points[i].x;
                let dy = player.y - points[i].y;
                let distance = Math.sqrt(dx*dx + dy*dy);

                if (distance < player.w/2 + points[i].r) {
                    // Puan Toplandı!
                    score += 10;
                    
                    // Görsel Efektler
                    createExplosion(points[i].x, points[i].y, "#00C4CC");
                    floatTexts.push(new FloatingText("+10", points[i].x, points[i].y));

                    points.splice(i, 1);
                    i--;
                    
                    // Zorluk Artışı (Her 100 puanda hızlanır)
                    if (score % 100 === 0) {
                        gameSpeed += 0.5;
                        difficultyMultiplier += 0.1;
                        floatTexts.push(new FloatingText("HIZLANDI!", canvas.width/2 - 50, canvas.height/2));
                    }

                } else if (points[i].x < 0) {
                    points.splice(i, 1);
                    i--;
                }
            }
        }

        function createExplosion(x, y, color) {
            for (let i = 0; i < 20; i++) {
                particles.push(new Particle(x, y, color));
            }
        }

        function handleParticles() {
            for (let i = 0; i < particles.length; i++) {
                particles[i].update();
                particles[i].draw();
                if (particles[i].life <= 0) {
                    particles.splice(i, 1);
                    i--;
                }
            }
        }

        function handleFloatingTexts() {
            for (let i = 0; i < floatTexts.length; i++) {
                floatTexts[i].update();
                floatTexts[i].draw();
                if (floatTexts[i].life <= 0) {
                    floatTexts.splice(i, 1);
                    i--;
                }
            }
        }

        // --- 2.6 ANA OYUN DÖNGÜSÜ (LOOP) ---
        function animate() {
            if (gameState === "PLAYING") {
                // Ekranı temizle
                ctx.clearRect(0, 0, canvas.width, canvas.height);
                
                // Arkaplan (Yıldızlar)
                stars.forEach(star => {
                    star.update();
                    star.draw();
                });

                // Oyuncu ve Objeler
                player.update();
                player.draw();
                
                handleObstacles();
                handlePoints();
                handleParticles();
                handleFloatingTexts();

                // HUD (Head-Up Display)
                drawHUD();

                frames++;
                requestAnimationFrame(animate);
            }
        }

        function drawHUD() {
            // Skor Levhası
            ctx.fillStyle = "white";
            ctx.font = "bold 20px 'Courier New'";
            ctx.fillText("SKOR: " + score, 20, 35);
            ctx.fillText("HIZ: " + gameSpeed.toFixed(1) + "x", 20, 65);
            ctx.fillText("YÜKSEK SKOR: " + highScore, canvas.width - 220, 35);
        }

        function gameOver() {
            gameState = "GAMEOVER";
            
            // Yüksek Skor Kaydı
            if (score > highScore) {
                highScore = score;
                localStorage.setItem('pathfinder_highscore', highScore);
            }
            
            // Yarı Şeffaf Arka Plan
            ctx.fillStyle = "rgba(11, 30, 54, 0.9)";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            
            // Game Over Yazısı
            ctx.fillStyle = "#FF6B6B";
            ctx.font = "bold 50px Montserrat";
            ctx.textAlign = "center";
            ctx.shadowBlur = 20;
            ctx.shadowColor = "#FF6B6B";
            ctx.fillText("OYUN BİTTİ!", canvas.width/2, canvas.height/2 - 30);
            ctx.shadowBlur = 0;
            
            // Skor Bilgisi
            ctx.fillStyle = "white";
            ctx.font = "30px Montserrat";
            ctx.fillText("Skorunuz: " + score, canvas.width/2, canvas.height/2 + 30);
            ctx.font = "20px Montserrat";
            ctx.fillStyle = "#00C4CC";
            ctx.fillText("En Yüksek Skor: " + highScore, canvas.width/2, canvas.height/2 + 70);

            // Butonu Göster
            const startBtn = document.getElementById("startBtn");
            if (startBtn) {
                startBtn.innerText = "TEKRAR DENE";
                startBtn.style.display = "inline-block";
                startBtn.style.background = "#FF6B6B"; // Kırmızı ton
            }
        }

        // --- 2.7 GLOBAL BAŞLATMA FONKSİYONU ---
        // window nesnesine atıyoruz ki HTML'deki onclick butonundan erişilebilsin
        window.startGame = function() {
            console.log("Oyun Başlatılıyor...");
            gameState = "PLAYING";
            score = 0;
            frames = 0;
            gameSpeed = 5;
            difficultyMultiplier = 1;
            
            // Dizileri Sıfırla
            obstacles = [];
            points = [];
            particles = [];
            floatTexts = [];
            
            // Oyuncu Konumunu Sıfırla
            player.y = 200;
            
            // Arayüz Elemanlarını Gizle
            const startBtn = document.getElementById("startBtn");
            const welcomeMsg = document.getElementById("welcomeMsg");
            
            if (startBtn) startBtn.style.display = "none";
            if (welcomeMsg) welcomeMsg.style.display = "none";
            
            // Döngüyü Başlat
            animate();
            
            // Sayfayı oyun alanına odakla
            canvas.scrollIntoView({behavior: "smooth", block: "center"});
        };

        // --- 2.8 KONTROLLER VE SCROLL ENGELLEME (KRİTİK BÖLÜM) ---
        window.addEventListener("keydown", (e) => {
            
            // SCROLL ENGELLEME
            // Eğer oyun oynanıyorsa ve yön tuşlarına basılıyorsa sayfayı kaydırma
            if(["ArrowUp", "ArrowDown", " "].includes(e.key) && gameState === "PLAYING") {
                e.preventDefault();
            }

            // OYUN İÇİ KONTROLLER
            if (gameState === "PLAYING") {
                if (e.key === "ArrowUp") player.y -= 30;   // Yukarı
                if (e.key === "ArrowDown") player.y += 30; // Aşağı
            } 
            // ENTER İLE BAŞLATMA
            else if (e.key === "Enter" && gameState !== "PLAYING") {
                window.startGame();
            }
        });

        // MOBİL DOKUNMATİK KONTROLLER (Opsiyonel Ekstra)
        canvas.addEventListener('touchstart', (e) => {
            if (gameState !== "PLAYING") {
                window.startGame();
            } else {
                // Ekrana dokunulan yere göre yukarı/aşağı git
                const touchY = e.touches[0].clientY;
                const rect = canvas.getBoundingClientRect();
                const relativeY = touchY - rect.top;
                
                if (relativeY < player.y) player.y -= 40;
                else player.y += 40;
                
                e.preventDefault(); // Mobilde de scroll'u engelle
            }
        }, {passive: false});

    } // Canvas kontrolü bitişi

}); // DOMContentLoaded bitişi