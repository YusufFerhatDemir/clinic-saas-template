# Skills System

Bu dizin proje-spesifik Claude Code skill'lerini içerir.

## Mevcut Skill'ler

### `/setup-site`
İnteraktif klinik site kurulum sihirbazı. Teknik bilgi gerektirmeden
soruları yanıtlayarak klinik platformunuzu kurar.

## Yeni Skill Oluşturma

Yeni bir skill eklemek için:

1. `.claude/skills/{skill-name}/SKILL.md` dosyası oluşturun
2. Frontmatter ekleyin:
   ```yaml
   ---
   name: skill-name
   description: Skill'in ne yaptığının kısa açıklaması
   version: 1.0.0
   date: YYYY-MM-DD
   ---
   ```
3. Skill içeriğini markdown formatında yazın
4. Claude Code'da `/skill-name` ile çağırın

## Skill Format

```markdown
---
name: my-skill
description: What this skill does
version: 1.0.0
date: 2026-02-24
---

# Skill Title

## Trigger
When to activate this skill

## Steps
1. First step
2. Second step

## Rules
- Rule 1
- Rule 2
```
