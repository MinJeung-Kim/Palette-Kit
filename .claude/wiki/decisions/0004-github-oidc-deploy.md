# 0004. GitHub OIDC로 AWS 배포 인증

- 상태: 채택

## 배경
원본 설계의 배포 워크플로는 장기 AWS 액세스 키(`AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`)를 GitHub Secrets에 두고 S3 동기화·CloudFront 무효화를 한다. 장기 키는 유출되면 회수 전까지 계속 쓸 수 있고, 주기적으로 교체해야 한다.

## 결정
- GitHub Actions의 OIDC 토큰으로 배포 전용 IAM 역할을 위임받는다 (`permissions: id-token: write`, `role-to-assume`).
- 역할 신뢰 정책은 GitHub OIDC 공급자와 이 저장소의 `main` 브랜치만 허용한다.
- 역할 권한은 대상 S3 버킷의 객체 읽기·쓰기·삭제·목록과 대상 CloudFront 배포의 무효화 생성으로 제한한다.
- GitHub에는 `AWS_DEPLOY_ROLE_ARN`, `S3_BUCKET_NAME`, `CLOUDFRONT_DIST_ID`만 둔다. 장기 액세스 키는 만들지 않는다.

## 검토한 대안
- 장기 액세스 키를 Secrets에 저장 (원본 설계): 설정이 단순하지만 유출 위험과 교체 부담이 있다.
- 로컬에서 수동 배포: 자동화가 없고, 개발자 PC에 운영 권한이 남는다.

## 결과
- 실행할 때마다 짧게 유효한 임시 자격 증명을 받으므로 유출 영향이 작다.
- AWS 계정에 GitHub OIDC 공급자와 IAM 역할을 한 번 설정해야 한다.
- 다른 브랜치·포크에서는 배포할 수 없다.
- 관련: `docs/architecture/infrastructure.md` "배포·CI/CD", `rules/security.md` "배포 (AWS)", `wiki/integrations.md` "AWS"
