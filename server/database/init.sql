
CREATE DATABASE IF NOT EXISTS taskmanager;
USE taskmanager;

-- Users
CREATE TABLE users (
    id INT PRIMARY KEY AUTO_INCREMENT,
    username VARCHAR(20) NOT NULL UNIQUE,
    password VARCHAR(250) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Task categories
CREATE TABLE task_category (
    id INT PRIMARY KEY AUTO_INCREMENT,
    category VARCHAR(50) NOT NULL UNIQUE
);

-- Tasks
CREATE TABLE task (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    category_id INT NOT NULL,
    task VARCHAR(255) NOT NULL,
    task_details TEXT,

    task_complete TINYINT(1) NOT NULL DEFAULT 0,
    priority TINYINT NOT NULL DEFAULT 0,

    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    complete_at TIMESTAMP NULL DEFAULT NULL,
    due_date    TIMESTAMP NOT NULL,

    is_daily TINYINT(1) NOT NULL DEFAULT 0,

    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (category_id) REFERENCES task_category(id),

    CONSTRAINT chk_task_priority CHECK (priority IN (0, 1, 2))
);

-- Default categories
INSERT INTO task_category (id, category)
VALUES
    (1, 'Personal'),
    (2, 'Wellness'),
    (3, 'Work');
