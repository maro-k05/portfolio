// All project content lives here. Edit text or add images, and the site updates itself.
// featured: true  -> also gets its own full-screen scene.
// category -> its group in "Projects by category" (names are listed at the end of this file).
// gallery: [caption, image path]
const PROJECTS = [
  {
    id: "smart-patient-room", category: "Final-year project", featured: true, title: "Smart Patient Room", field: "Final-year project, AI and computer vision",
    cover: "images/fyp1/smart-patient-room.webp",
    short: "Watches over hospital patients with a depth camera, tracking activity and raising safety alerts.",
    overview: "An AI-driven multimodal patient monitoring capstone designed with Notre Dame de Secours University Hospital. The system combines depth-camera activity monitoring with a planned pressure-mat fusion approach and a dashboard for vitals, trends and safety alerts.",
    gallery: [],
    features: ["YOLOv8 person and bed detection", "RealSense D435i depth sensing", "Pose estimation and blanket occlusion study", "Planned pressure-mat fusion for bed occupancy", "Dashboard for vitals, activity and safety alerts"],
    tech: ["Python", "YOLOv8", "RealSense D435i", "HRNet", "ViTPose", "MediaPipe", "Sensor Fusion"]
  },
  {
    id: "pepper", category: "Robotics", featured: true, model: true, title: "Pepper AI Teaching Assistant", field: "Human–robot interaction",
    cover: "images/pepper/pepper-classroom.jpg",
    short: "A humanoid robot that gives the lecture, takes attendance by face and answers raised hands.",
    overview: "An advanced HRI project where Pepper acts as an AI teaching assistant. It includes classroom presentation, face recognition, attendance automation, hand-raise detection, Gemini AI question answering, tablet pages, survey QR, quizzes and AI image filters.",
    gallery: [
      ["Pepper teaching in class", "images/pepper/pepper-teaching.jpg"],
      ["Tablet interface", "images/pepper/tablet-ui.jpg"],
      ["Face recognition attendance", "images/pepper/face-recognition.jpg"],
      ["AI photo filter", "images/pepper/ai-photo-filter.jpg"],
      ["Gemini question answering", "images/pepper/gemini-qa.jpg"],
      ["Hand-raise detection and mapping", "images/pepper/hand-raise-map.jpg"]
    ],
    features: ["Pepper lecture and gestures", "Face recognition for students", "Hand-raise detection with spatial mapping", "Gemini API Q&A", "Attendance sheet automation", "Survey QR code on Pepper tablet", "AI photo filters with Flask backend"],
    tech: ["Python", "NAOqi", "OpenCV", "Face Recognition", "Gemini API", "Flask", "TCP Sockets", "HTML/CSS/JS"]
  },
  {
    id: "multilingual-rag", category: "Deep learning", featured: true, title: "Multilingual Multi-Type RAG", field: "Deep learning",
    cover: "images/deeplearning/multilingual-rag.webp",
    short: "Answers questions from mixed document types and languages, grounded in what it retrieves.",
    overview: "Built a retrieval-augmented generation system that handles multiple document types and languages, retrieving relevant context to support grounded answers.",
    gallery: [],
    features: ["Multi-language document processing", "Document ingestion and chunking", "Context retrieval", "Grounded answer generation"],
    tech: ["RAG", "Python", "NLP", "Document Retrieval"]
  },
  {
    id: "mask", category: "Machine learning", featured: true, title: "Face Mask Detection", field: "Computer vision",
    cover: "images/ml/mask-detection.jpg",
    short: "A convolutional network that spots who is wearing a mask and who is not.",
    overview: "A CNN image classification project that detects with-mask and without-mask classes. It includes preprocessing, training, evaluation, confusion matrices, GPU acceleration and inference visualization.",
    gallery: [
      ["Detection result", "images/ml/mask-result.jpg"],
      ["Architecture comparison", "images/ml/training-curves.jpg"],
      ["Confusion view", "images/ml/confusion-matrix.jpg"]
    ],
    features: ["CNN image classification", "With-mask and without-mask classes", "Preprocessing and normalization", "Accuracy and loss curves", "Confusion matrix", "CUDA/PyTorch acceleration"],
    tech: ["Python", "PyTorch", "OpenCV", "CNN", "CUDA", "Matplotlib"]
  },
  {
    id: "wro", category: "Robotics", featured: true, model: true, title: "World Robot Olympiad", field: "Robotics competition, 2nd place 2024",
    cover: "images/wro/wiring.jpg",
    short: "A competition robot our team built, wired and programmed, and took to second place.",
    overview: "A robotics competition achievement where we built and programmed a robot using sensors, robotics logic, Arduino/Raspberry Pi concepts, teamwork and problem solving.",
    gallery: [
      ["Second-place medal", "images/wro/award.jpg"],
      ["Programming at the competition", "images/wro/robot-front.jpg"],
      ["Robot chassis", "images/wro/chassis.jpg"],
      ["Sensor testing", "images/wro/sensors.jpg"],
      ["The team", "images/wro/team.jpg"],
      ["Competition venue", "images/wro/wro-robot.jpg"]
    ],
    features: ["Second-place achievement", "Robot building and testing", "Sensor integration", "Arduino/Raspberry Pi practice", "Competition problem solving", "Teamwork under pressure"],
    tech: ["Arduino", "Raspberry Pi", "Sensors", "Robotics", "Embedded Systems", "Team Engineering"]
  },
  {
    id: "pepper-events", category: "Robotics", title: "Pepper's Moments", field: "Robot at university and hospital events",
    cover: "images/pepper/pepper-moments.jpg",
    // video: plays on the card (preview: small silent version) and opens full size in the project.
    video: { src: "videos/pepper-moments.mp4", preview: "videos/pepper-moments-preview.mp4" },
    overview: "Pepper started as our class project, then went out to meet people: new students, graduates, a full auditorium and hospital patients at Christmas.",
    // events: each one has a short text and media. A third value in a media entry is a video, and the second is then its still picture.
    events: [
      { title: "Class project", when: "Spring 2026", text: "Where it began, with our team getting Pepper to talk, move and recognise people.",
        media: [["Class project, video", "images/pepper-events/class-project-reel.jpg", "videos/class-project.mp4"], ["Our team with Pepper", "images/pepper-events/class-team.jpg"], ["Me and Pepper", "images/pepper-events/class-maria.jpg"]] },
      { title: "Orientation day", when: "April 2026", text: "Pepper danced, greeted the new students and took their pictures.",
        media: [["Orientation day, video", "images/pepper-events/orientation-day-reel.jpg", "videos/orientation-day.mp4"], ["The team at our stand", "images/pepper-events/orientation-team.jpg"], ["Pepper taking pictures of students", "images/pepper-events/orientation-posing.jpg"]] },
      { title: "Graduation day", when: "June 2026", text: "In a cap and a gold sash, Pepper celebrated with the class of 2026.",
        media: [["Graduation day, video", "images/pepper-events/graduation-day-reel.jpg", "videos/graduation-day.mp4"], ["Cheering for the graduates", "images/pepper-events/graduation-arms.jpg"], ["Me and Pepper", "images/pepper-events/graduation-maria.jpg"]] },
      { title: "EdTech Lab launch", when: "October 2026", text: "Pepper stood on stage and welcomed guests at the official launch of the lab.",
        media: [["EdTech Lab launch, video", "images/pepper-events/edtech-lab-reel.jpg", "videos/edtech-lab.mp4"], ["Welcome to USEK", "images/pepper-events/edtech-welcome.jpg"], ["In front of the auditorium", "images/pepper-events/edtech-hall.jpg"]] },
      { title: "Saint Barbara's Day", when: "December 2026", text: "Two Peppers in masks and capes, with the robot dog in costume too.",
        media: [["Saint Barbara's Day, video", "images/pepper-events/saint-barbara-reel.jpg", "videos/saint-barbara.mp4"], ["Me with the masked Peppers", "images/pepper-events/barbara-maria.jpg"], ["The robot dog joins in", "images/pepper-events/barbara-dog.jpg"]] },
      { title: "Christmas at the hospital", when: "December 2026", text: "Pepper visited patients with sweets and a Christmas message.",
        media: [["Christmas at the hospital, video", "images/pepper-events/christmas-hospital-reel.jpg", "videos/christmas-hospital.mp4"], ["Ready with the sweets", "images/pepper-events/christmas-candy.jpg"], ["The whole team with Pepper", "images/pepper-events/christmas-team.jpg"]] }
    ],
    features: [], gallery: [],
    tech: []
  },
  {
    id: "usek-chatbot", category: "Deep learning", title: "USEK AI Chatbot", field: "Deep learning",
    cover: "images/deeplearning/usek-chatbot.webp",
    overview: "Developed a university virtual assistant using retrieval-augmented generation, web crawling and scraping to answer questions from university information.",
    gallery: [],
    features: ["University website crawling", "Web content scraping", "Knowledge indexing", "Context-aware university Q&A"],
    tech: ["RAG", "Python", "Web Crawling", "Web Scraping", "NLP"]
  },
  {
    id: "gazette-chatbot", category: "Deep learning", title: "Official Gazette Chatbot", field: "Deep learning and OCR",
    cover: "images/deeplearning/gazette-chatbot.webp",
    overview: "Built a RAG chatbot for the Lebanese Official Gazette that uses optical character recognition to extract text from scanned documents and retrieve relevant passages.",
    gallery: [],
    features: ["OCR for scanned Gazette documents", "Text preparation and indexing", "Relevant passage retrieval", "Document-grounded answers"],
    tech: ["RAG", "OCR", "Python", "NLP"]
  },
  {
    id: "forgery", category: "Machine learning", title: "Banknote Forgery Detection", field: "Machine learning",
    cover: "images/ml/banknotes.jpg",
    overview: "A machine learning classification project that identifies forged and authentic banknotes using extracted features, preprocessing, model training and evaluation metrics.",
    gallery: [
      ["Inspecting a banknote", "images/ml/banknote-forgery.jpg"],
      ["Network structure", "images/ml/banknote-features.jpg"],
      ["Prediction result", "images/ml/banknote-prediction.jpg"]
    ],
    features: ["Forgery classification", "Feature preprocessing", "Train/test split", "Model comparison", "Accuracy metrics", "Visualization of results"],
    tech: ["Python", "NumPy", "Pandas", "Scikit-Learn", "Matplotlib", "Classification"]
  },
  {
    id: "breast-cancer", category: "Machine learning", title: "Breast Cancer Detection", field: "Machine learning",
    cover: "images/ml/breast-cancer.jpg",
    overview: "A machine learning project for breast cancer prediction using preprocessing, feature analysis, model training, confusion matrices and evaluation metrics.",
    gallery: [
      ["Dataset split", "images/ml/breast-dataset.jpg"],
      ["Sample analysis", "images/ml/breast-sample.jpg"],
      ["Neural network", "images/ml/breast-network.jpg"],
      ["Confusion view", "images/ml/breast-confusion.jpg"],
      ["Prediction result", "images/ml/breast-prediction.jpg"]
    ],
    features: ["Cancer classification", "Feature preprocessing", "Data cleaning", "Confusion matrix evaluation", "Prediction system", "Accuracy analysis"],
    tech: ["Python", "Pandas", "NumPy", "Scikit-Learn", "Matplotlib", "Machine Learning"]
  },
  {
    id: "quizmaze", category: "Web and software", title: "QuizMaze Platform", field: "Full-stack web",
    cover: "images/quizmaze/home.jpg",
    overview: "A full-stack quiz platform with accounts, quiz types, difficulty levels, score tracking and progress tracking. Designed for interactive learning and dynamic content.",
    gallery: [
      ["Login and account page", "images/quizmaze/login.jpg"],
      ["Quiz categories", "images/quizmaze/categories.jpg"],
      ["Difficulty levels", "images/quizmaze/levels.jpg"],
      ["Progress tracking", "images/quizmaze/progress.jpg"]
    ],
    features: ["User authentication", "Multiple quiz categories", "Easy, medium and hard levels", "Score tracking", "Progress history", "Dynamic content"],
    tech: ["HTML", "CSS", "JavaScript", "PHP", "MySQL", "Full-Stack"]
  },
  {
    id: "webpg", category: "Web and software", title: "Web Programming Website", field: "Responsive website",
    cover: "images/webpg/history.jpg",
    overview: "A responsive educational website for the Web Programming course (GIN 446), covering web history, security threats, mobile-first design, internet statistics and Arabic educational content.",
    gallery: [
      ["CSS section", "images/webpg/homepage.jpg"],
      ["Topic cards", "images/webpg/security.jpg"],
      ["Interactive game", "images/webpg/mobile.jpg"]
    ],
    features: ["Responsive pages", "Modern UI", "Animations", "Educational sections", "Arabic summary page", "Netlify deployment"],
    tech: ["HTML", "CSS", "JavaScript", "Netlify", "Responsive Design"]
  },
  {
    id: "bereal", category: "Web and software", title: "BeReal Application Design", field: "Software engineering",
    cover: "images/bereal/uml.jpg",
    overview: "An Object-Oriented Design project focused on the BeReal application, including use cases, UML diagrams, class diagrams, workflow analysis and functionality enhancement.",
    gallery: [
      ["Use case diagram", "images/bereal/usecase.jpg"],
      ["Sequence diagram", "images/bereal/sequence.jpg"],
      ["Workflow analysis", "images/bereal/workflow.jpg"]
    ],
    features: ["UML modeling", "Use case diagrams", "Class diagrams", "Sequence diagrams", "Workflow design", "Software requirements"],
    tech: ["UML", "OOD", "Software Engineering", "Use Cases", "System Design"]
  },
  {
    id: "battleship", category: "Web and software", title: "Battleship Game", field: "Object-oriented game",
    cover: "images/battleship/game-board.jpg",
    overview: "A text-interface Battleship game built to demonstrate object-oriented programming, class responsibilities, game board logic, turns, hits, misses and win detection.",
    gallery: [
      ["Game board grid", "images/battleship/board.jpg"],
      ["Ship placement", "images/battleship/ships.jpg"],
      ["Attack flow", "images/battleship/attack.jpg"]
    ],
    features: ["Text interface", "Object-oriented design", "Board management", "Ship placement", "Player turns", "Win detection"],
    tech: ["Java", "OOP", "Console Application", "Game Logic"]
  }
];

const SKILLS = [
  ["Languages", ["Java", "Python", "C++", "C", "SQL", "JavaScript", "VB.NET"]],
  ["Web and software", ["HTML", "CSS", "PHP", "MySQL", "Full-Stack Development", "OOP", "UML", "WPF", "XAML"]],
  ["AI and machine learning", ["Machine Learning", "Neural Networks", "PyTorch", "Scikit-Learn", "Pandas", "NumPy", "Matplotlib", "Data Visualization"]],
  ["Computer vision and HRI", ["OpenCV", "Face Recognition", "Mask Detection", "Hand-Raise Detection", "Pepper Robot", "NAOqi", "Gemini API", "Flask"]],
  ["Robotics and embedded", ["Arduino", "Raspberry Pi", "Sensors", "Embedded Systems", "Client-Server Architecture", "TCP Sockets", "Hardware Testing"]],
  ["Tools and platforms", ["VS Code", "Jupyter Notebook", "Proteus", "MASM32", "Netlify", "Git Basics", "Windows 11", "Linux"]]
];

// Project categories, in the order they appear. Each project's "category" must match one of these.
// The pillars in "By the numbers" count the projects in each category automatically.
const CATEGORIES = ["Final-year project", "Robotics", "Deep learning", "Machine learning", "Web and software"];
const NUMBERS = CATEGORIES.map(name => [name, PROJECTS.filter(p => p.category === name).length]).sort((a, b) => b[1] - a[1]);
