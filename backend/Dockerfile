FROM mcr.microsoft.com/dotnet/sdk:11.0 AS build
WORKDIR /src
COPY .editorconfig Directory.Build.props Directory.Packages.props global.json Storology.slnx ./
COPY src/ src/
RUN dotnet publish src/Storology.Api/Storology.Api.csproj -c Release -o /app/publish

FROM mcr.microsoft.com/dotnet/aspnet:11.0
WORKDIR /app
COPY --from=build /app/publish .
COPY src/Storology.Api/uploads /app/uploads
EXPOSE 5000
ENTRYPOINT ["sh", "-c", "exec dotnet Storology.Api.dll --urls http://0.0.0.0:${PORT:-5000}"]
